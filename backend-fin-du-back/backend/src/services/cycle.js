import { transaction } from '../db/pool.js'
import { TAUX_PENALITE, calculerCommission } from './regles.js'
import { ajouterJours, formatDate } from '../utils/dates.js'
import { formatMontant, partager } from '../utils/argent.js'
import { notifier, journaliser } from './notifier.js'

// =====================================================================
// Tâches automatiques du cycle mensuel.
//
// Toutes les fonctions reçoivent la date du jour ("AAAA-MM-JJ") en paramètre, au lieu de
// lire l'horloge : on peut ainsi SIMULER n'importe quelle date pour tester
// (par exemple : « que se passe-t-il le 11 janvier ? »).
//
// Elles sont "idempotentes" : les lancer deux fois le même jour ne crée aucun doublon
// (grâce aux contraintes UNIQUE et à ON CONFLICT DO NOTHING).
// =====================================================================

export async function executerTachesDuJour(aujourdhui) {
  // L'ordre compte : le 1er du mois, on clôture d'abord le mois précédent et on traite
  // ses impayés (qui peuvent suspendre un membre), AVANT d'ouvrir le nouveau mois.
  return transaction(async (client) => ({
    toursClotures: await cloturerTours(client, aujourdhui),
    impayesTraites: await traiterImpayes(client, aujourdhui),
    toursReportes: await reporterToursDesSuspendus(client, aujourdhui),
    toursOuverts: await ouvrirTours(client, aujourdhui),
    penalitesCreees: await detecterRetards(client, aujourdhui),
    commissionsCreees: await creerCommissions(client, aujourdhui),
    commissionsPrelevees: await preleverCommissions(client, aujourdhui),
    echangesAnnules: await annulerEchangesExpires(client, aujourdhui),
    cyclesTermines: await terminerCycles(client, aujourdhui),
    notificationsEnvoyees: await envoyerRappels(client, aujourdhui),
  }))
}

// ---------------------------------------------------------------------
// 0. RG-34 : le tour d'un membre suspendu est mis en attente.
//    Si le bénéficiaire du mois qui commence est suspendu, son tour est échangé avec celui
//    du prochain membre en règle. (S'il est le dernier, il n'y a personne avec qui échanger.)
// ---------------------------------------------------------------------
async function reporterToursDesSuspendus(client, aujourdhui) {
  const { rows: tours } = await client.query(
    `SELECT t.id, t.tontine_id, t.mois, t.beneficiaire_id, a.utilisateur_id, tn.nom
       FROM tour t
       JOIN adhesion a ON a.id = t.beneficiaire_id
       JOIN tontine tn ON tn.id = t.tontine_id
      WHERE t.statut = 'a_venir' AND t.mois <= $1::date AND a.statut = 'suspendu'
      ORDER BY t.mois`,
    [aujourdhui],
  )
  let reportes = 0
  for (const tour of tours) {
    const { rows: suivants } = await client.query(
      `SELECT t.id, t.mois, t.beneficiaire_id, a.utilisateur_id
         FROM tour t JOIN adhesion a ON a.id = t.beneficiaire_id
        WHERE t.tontine_id = $1 AND t.statut = 'a_venir' AND t.mois > $2 AND a.statut = 'actif'
        ORDER BY t.mois LIMIT 1`,
      [tour.tontine_id, tour.mois],
    )
    const suivant = suivants[0]
    if (!suivant) continue

    // Échange des deux tours (en vidant d'abord l'un d'eux : contrainte RG-08)
    await client.query(`UPDATE tour SET beneficiaire_id = NULL WHERE id = $1`, [tour.id])
    await client.query(`UPDATE tour SET beneficiaire_id = $2 WHERE id = $1`, [suivant.id, tour.beneficiaire_id])
    await client.query(`UPDATE tour SET beneficiaire_id = $2 WHERE id = $1`, [tour.id, suivant.beneficiaire_id])
    reportes++

    const mois = (iso) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    await notifier(client, {
      utilisateurId: tour.utilisateur_id, tontineId: tour.tontine_id, type: 'tour_reporte',
      message: `Votre adhésion à « ${tour.nom} » est suspendue : votre tour est reporté de ${mois(tour.mois)} à ${mois(suivant.mois)}. Réglez vos dettes pour redevenir actif.`,
      cle: `tour-reporte-${tour.id}-${tour.beneficiaire_id}`,
    })
    await notifier(client, {
      utilisateurId: suivant.utilisateur_id, tontineId: tour.tontine_id, type: 'tour_avance',
      message: `Bonne nouvelle : vous recevez la cagnotte de « ${tour.nom} » plus tôt, en ${mois(tour.mois)}.`,
      cle: `tour-avance-${tour.id}-${suivant.beneficiaire_id}`,
    })
    await journaliser(client, {
      tontineId: tour.tontine_id, action: 'tour_reporte',
      details: { tourId: tour.id, suspendu: tour.beneficiaire_id, remplacant: suivant.beneficiaire_id },
    })
  }
  return reportes
}

// ---------------------------------------------------------------------
// 1. Le mois commence : le tour passe "en cours" et chaque membre reçoit sa cotisation (RG-05).
//    Les membres suspendus cotisent aussi ; seuls ceux qui sont partis ne cotisent plus.
// ---------------------------------------------------------------------
async function ouvrirTours(client, aujourdhui) {
  const { rows } = await client.query(
    `WITH ouverts AS (
       UPDATE tour SET statut = 'en_cours'
        WHERE statut = 'a_venir' AND mois <= $1::date
        RETURNING id, tontine_id
     ), cotisations AS (
       INSERT INTO cotisation (tour_id, adhesion_id, montant_du)
       SELECT o.id, a.id, t.montant_mensuel
         FROM ouverts o
         JOIN tontine t ON t.id = o.tontine_id
         JOIN adhesion a ON a.tontine_id = o.tontine_id AND a.statut IN ('actif', 'suspendu')
       ON CONFLICT (tour_id, adhesion_id) DO NOTHING
       RETURNING id
     )
     SELECT (SELECT count(*) FROM ouverts)::int AS nombre`,
    [aujourdhui],
  )
  return rows[0].nombre
}

// ---------------------------------------------------------------------
// 2. La date limite est passée : chaque cotisation encore due reçoit une pénalité de 5 % (RG-16, RG-17).
//    Exception : le membre qui a DÉCLARÉ son paiement à temps n'est pas pénalisé.
// ---------------------------------------------------------------------
async function detecterRetards(client, aujourdhui) {
  const { rowCount } = await client.query(
    `INSERT INTO penalite (adhesion_id, tour_retard_id, montant)
     SELECT c.adhesion_id, c.tour_id, round(tn.montant_mensuel * $2::int / 10000.0)::int
       FROM cotisation c
       JOIN tour t ON t.id = c.tour_id
       JOIN tontine tn ON tn.id = t.tontine_id
      WHERE c.statut = 'due'
        AND t.date_limite < $1::date
        AND NOT EXISTS (
          SELECT 1 FROM paiement p
           WHERE p.objet = 'cotisation' AND p.objet_id = c.id
             AND p.rejete_le IS NULL
             AND (p.declare_le AT TIME ZONE 'UTC')::date <= t.date_limite
        )
     ON CONFLICT (adhesion_id, tour_retard_id) DO NOTHING`,
    [aujourdhui, TAUX_PENALITE],
  )
  return rowCount
}

// ---------------------------------------------------------------------
// 3. Le mois suivant commence : le tour est clôturé.
// ---------------------------------------------------------------------
async function cloturerTours(client, aujourdhui) {
  const { rowCount } = await client.query(
    `UPDATE tour SET statut = 'cloture'
      WHERE statut = 'en_cours' AND (mois + interval '1 month')::date <= $1::date`,
    [aujourdhui],
  )
  return rowCount
}

// ---------------------------------------------------------------------
// 4. Impayés (RG-29, RG-30, RG-33 à RG-35).
//    Une cotisation toujours due après la clôture du mois (et sans paiement en attente
//    de confirmation) devient "impayée" :
//    a) la caution du membre comble ce qu'elle peut : le responsable la reverse au bénéficiaire ;
//    b) tontine garantie : le responsable complète le reste sous 3 jours, et le membre lui doit ce reste ;
//       tontine simple : le membre doit le reste directement au bénéficiaire ;
//    c) après deux mois impayés, le membre est suspendu.
// ---------------------------------------------------------------------
async function traiterImpayes(client, aujourdhui) {
  const { rows: impayes } = await client.query(
    `SELECT c.id, c.adhesion_id, c.montant_du, c.tour_id,
            t.mois, t.beneficiaire_id,
            b.utilisateur_id AS beneficiaire_utilisateur_id,
            ub.prenom AS beneficiaire_prenom,
            a.utilisateur_id AS membre_utilisateur_id,
            um.prenom AS membre_prenom,
            tn.id AS tontine_id, tn.nom AS tontine_nom, tn.type, tn.responsable_id,
            ca.id AS caution_id, ca.statut AS caution_statut, ca.montant_disponible
       FROM cotisation c
       JOIN tour t ON t.id = c.tour_id
       JOIN tontine tn ON tn.id = t.tontine_id
       JOIN adhesion a ON a.id = c.adhesion_id
       JOIN utilisateur um ON um.id = a.utilisateur_id
       JOIN adhesion b ON b.id = t.beneficiaire_id
       JOIN utilisateur ub ON ub.id = b.utilisateur_id
       LEFT JOIN caution ca ON ca.adhesion_id = c.adhesion_id
      WHERE t.statut = 'cloture' AND c.statut = 'due'
        AND NOT EXISTS (
          SELECT 1 FROM paiement p
           WHERE p.objet = 'cotisation' AND p.objet_id = c.id
             AND p.confirme_le IS NULL AND p.rejete_le IS NULL
        )
      FOR UPDATE OF c`,
  )

  for (const impaye of impayes) {
    await client.query(`UPDATE cotisation SET statut = 'impayee' WHERE id = $1`, [impaye.id])
    const moisTexte = impaye.mois.slice(5, 7) + '/' + impaye.mois.slice(0, 4)

    // Le bénéficiaire qui ne paie pas sa propre cotisation reçoit simplement moins : rien d'autre à faire.
    if (impaye.adhesion_id === impaye.beneficiaire_id) continue

    const dateLimiteVersement = ajouterJours(aujourdhui, 3)
    const messages = []

    // a) La caution comble ce qu'elle peut
    const cautionUtilisable = ['detenue', 'entamee'].includes(impaye.caution_statut) ? impaye.montant_disponible : 0
    const couvert = Math.min(cautionUtilisable, impaye.montant_du)
    if (couvert > 0) {
      await client.query(
        `UPDATE caution SET montant_disponible = montant_disponible - $2, statut = 'entamee' WHERE id = $1`,
        [impaye.caution_id, couvert],
      )
      await creerVersement(client, {
        tontineId: impaye.tontine_id, tourId: impaye.tour_id, beneficiaireId: impaye.beneficiaire_utilisateur_id,
        adhesionId: impaye.adhesion_id, montant: couvert, motif: 'caution', dateLimite: dateLimiteVersement,
      })
      messages.push(`votre caution a été utilisée (${formatMontant(couvert)}) : vous devez la reconstituer avant la prochaine date limite`)
    }

    // b) Le reste
    const reste = impaye.montant_du - couvert
    if (reste > 0) {
      const garantie = impaye.type === 'garantie'
      if (garantie) {
        await creerVersement(client, {
          tontineId: impaye.tontine_id, tourId: impaye.tour_id, beneficiaireId: impaye.beneficiaire_utilisateur_id,
          adhesionId: impaye.adhesion_id, montant: reste, motif: 'garantie', dateLimite: dateLimiteVersement,
        })
      }
      await client.query(
        `INSERT INTO dette (tontine_id, debiteur_id, creancier_id, montant, motif, tour_id)
         VALUES ($1, $2, $3, $4, 'impaye', $5)
         ON CONFLICT DO NOTHING`,
        [impaye.tontine_id, impaye.adhesion_id,
          garantie ? impaye.responsable_id : impaye.beneficiaire_utilisateur_id, reste, impaye.tour_id],
      )
      messages.push(`il reste ${formatMontant(reste)} à rembourser à ${garantie ? 'votre responsable, qui a garanti la cagnotte' : impaye.beneficiaire_prenom}`)
    }

    await notifier(client, {
      utilisateurId: impaye.membre_utilisateur_id, tontineId: impaye.tontine_id, type: 'impaye',
      message: `Votre cotisation de ${moisTexte} pour « ${impaye.tontine_nom} » n'a pas été payée : ${messages.join(', et ')}.`,
      cle: `impaye-cotisation-${impaye.id}`,
    })
    if (couvert > 0 || impaye.type === 'garantie') {
      await notifier(client, {
        utilisateurId: impaye.responsable_id, tontineId: impaye.tontine_id, type: 'versement_a_faire',
        message: `${impaye.membre_prenom} n'a pas payé sa cotisation de ${moisTexte}. Vous devez verser ${formatMontant(impaye.montant_du)} à ${impaye.beneficiaire_prenom} avant le ${formatDate(dateLimiteVersement)}.`,
        cle: `versement-impaye-${impaye.id}`,
      })
    }
    await journaliser(client, {
      tontineId: impaye.tontine_id, action: 'cotisation_impayee',
      details: { cotisationId: impaye.id, couvertParCaution: couvert, reste },
    })

    // c) Suspension après deux mois impayés (RG-34)
    const { rows } = await client.query(
      `UPDATE adhesion SET statut = 'suspendu'
        WHERE id = $1 AND statut = 'actif'
          AND (SELECT count(*) FROM cotisation WHERE adhesion_id = $1 AND statut = 'impayee') >= 2
        RETURNING id`,
      [impaye.adhesion_id],
    )
    if (rows[0]) {
      await notifier(client, {
        utilisateurId: impaye.responsable_id, tontineId: impaye.tontine_id, type: 'suspension',
        message: `${impaye.membre_prenom} a deux mois impayés : son adhésion à « ${impaye.tontine_nom} » est suspendue.`,
        cle: `suspension-adhesion-${impaye.adhesion_id}`,
      })
      await journaliser(client, { tontineId: impaye.tontine_id, action: 'adhesion_suspendue', details: { adhesionId: impaye.adhesion_id } })
    }
  }
  return impayes.length
}

async function creerVersement(client, { tontineId, tourId, beneficiaireId, adhesionId, montant, motif, dateLimite = null }) {
  await client.query(
    `INSERT INTO versement (tontine_id, tour_id, beneficiaire_id, adhesion_concernee_id, montant, motif, date_limite)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT DO NOTHING`,
    [tontineId, tourId, beneficiaireId, adhesionId, montant, motif, dateLimite],
  )
}

// ---------------------------------------------------------------------
// 5. Commission de 3 % (RG-27, RG-31a) : quand un mois d'une tontine garantie est clôturé,
//    le bénéficiaire doit reverser la commission au responsable sous 48 heures.
// ---------------------------------------------------------------------
async function creerCommissions(client, aujourdhui) {
  const { rows } = await client.query(
    `SELECT t.id AS tour_id, t.beneficiaire_id, b.utilisateur_id AS beneficiaire_utilisateur_id,
            tn.id AS tontine_id, tn.nom, tn.taux_commission, tn.responsable_id,
            (SELECT count(*)::int FROM cotisation c WHERE c.tour_id = t.id) * tn.montant_mensuel AS cagnotte
       FROM tour t
       JOIN tontine tn ON tn.id = t.tontine_id
       JOIN adhesion b ON b.id = t.beneficiaire_id
      WHERE t.statut = 'cloture' AND tn.type = 'garantie' AND tn.taux_commission > 0
        AND b.utilisateur_id <> tn.responsable_id
        AND NOT EXISTS (SELECT 1 FROM dette d WHERE d.tour_id = t.id AND d.motif = 'commission')`,
  )

  for (const tour of rows) {
    const montant = calculerCommission(tour.cagnotte, tour.taux_commission)
    if (montant <= 0) continue
    const echeance = ajouterJours(aujourdhui, 2)
    await client.query(
      `INSERT INTO dette (tontine_id, debiteur_id, creancier_id, montant, motif, tour_id, date_echeance)
       VALUES ($1, $2, $3, $4, 'commission', $5, $6)
       ON CONFLICT DO NOTHING`,
      [tour.tontine_id, tour.beneficiaire_id, tour.responsable_id, montant, tour.tour_id, echeance],
    )
    await notifier(client, {
      utilisateurId: tour.beneficiaire_utilisateur_id, tontineId: tour.tontine_id, type: 'commission',
      message: `Vous avez reçu la cagnotte de « ${tour.nom} ». Reversez la commission de ${formatMontant(montant)} au responsable avant le ${formatDate(echeance)}, sinon elle sera prélevée sur votre caution.`,
      cle: `commission-tour-${tour.tour_id}`,
    })
  }
  return rows.length
}

// RG-31a : commission non reversée après 48 heures → prélevée sur la caution du bénéficiaire.
// (Le responsable détient déjà la caution : aucun transfert d'argent n'est nécessaire.)
async function preleverCommissions(client, aujourdhui) {
  const { rows } = await client.query(
    `SELECT d.id, d.montant, d.tontine_id, d.debiteur_id, a.utilisateur_id,
            ca.id AS caution_id, ca.montant_disponible
       FROM dette d
       JOIN adhesion a ON a.id = d.debiteur_id
       JOIN caution ca ON ca.adhesion_id = d.debiteur_id
      WHERE d.motif = 'commission' AND d.statut = 'ouverte'
        AND d.date_echeance < $1::date
        AND ca.statut IN ('detenue', 'entamee') AND ca.montant_disponible > 0
        AND NOT EXISTS (
          SELECT 1 FROM paiement p
           WHERE p.objet = 'dette' AND p.objet_id = d.id AND p.confirme_le IS NULL AND p.rejete_le IS NULL
        )
      FOR UPDATE OF d`,
    [aujourdhui],
  )

  for (const dette of rows) {
    const preleve = Math.min(dette.montant, dette.montant_disponible)
    await client.query(
      `UPDATE caution SET montant_disponible = montant_disponible - $2, statut = 'entamee' WHERE id = $1`,
      [dette.caution_id, preleve],
    )
    if (preleve === dette.montant) {
      await client.query(`UPDATE dette SET statut = 'reglee', reglee_le = now() WHERE id = $1`, [dette.id])
    } else {
      await client.query(`UPDATE dette SET montant = montant - $2 WHERE id = $1`, [dette.id, preleve])
    }
    await notifier(client, {
      utilisateurId: dette.utilisateur_id, tontineId: dette.tontine_id, type: 'commission_prelevee',
      message: `La commission n'a pas été reversée à temps : ${formatMontant(preleve)} ont été prélevés sur votre caution. Pensez à la reconstituer.`,
      cle: `commission-prelevee-${dette.id}`,
    })
    await journaliser(client, { tontineId: dette.tontine_id, action: 'commission_prelevee_sur_caution', details: { detteId: dette.id, montant: preleve } })
  }
  return rows.length
}

// ---------------------------------------------------------------------
// 6. Échanges de tours expirés (RG-14) : le mois cédé a commencé sans échange confirmé.
// ---------------------------------------------------------------------
async function annulerEchangesExpires(client, aujourdhui) {
  const { rows } = await client.query(
    `UPDATE echange e SET statut = 'annule'
       FROM tour t
      WHERE t.id = e.tour_cede_id
        AND e.statut IN ('ouvert', 'en_attente_confirmation')
        AND t.mois <= $1::date
      RETURNING e.id, e.cedant_id, t.tontine_id`,
    [aujourdhui],
  )
  for (const echange of rows) {
    const { rows: membres } = await client.query(`SELECT utilisateur_id FROM adhesion WHERE id = $1`, [echange.cedant_id])
    await notifier(client, {
      utilisateurId: membres[0].utilisateur_id, tontineId: echange.tontine_id, type: 'echange',
      message: 'Aucun échange n\'a été confirmé à temps : vous gardez votre tour.',
      cle: `echange-expire-${echange.id}`,
    })
  }
  return rows.length
}

// ---------------------------------------------------------------------
// 7. Fin du cycle (RG-21, RG-22, RG-36) : tous les mois sont clôturés et il n'y a plus
//    de paiement de cotisation en attente.
//    - les pénalités payées sont partagées entre les membres jamais en retard
//      (ou entre tous, si tout le monde a eu un retard) ;
//    - les cautions sont rendues aux membres sans dette.
// ---------------------------------------------------------------------
async function terminerCycles(client) {
  const { rows: tontines } = await client.query(
    `SELECT tn.id, tn.nom FROM tontine tn
      WHERE tn.statut = 'en_cours'
        AND NOT EXISTS (SELECT 1 FROM tour t WHERE t.tontine_id = tn.id AND t.statut IN ('a_venir', 'en_cours'))
        AND NOT EXISTS (SELECT 1 FROM cotisation c JOIN tour t ON t.id = c.tour_id
                         WHERE t.tontine_id = tn.id AND c.statut = 'due')
      FOR UPDATE OF tn`,
  )

  for (const tontine of tontines) {
    const { rows: membres } = await client.query(
      `SELECT a.id, a.utilisateur_id, a.ordre_inscription,
              EXISTS (SELECT 1 FROM penalite pe WHERE pe.adhesion_id = a.id) AS a_eu_un_retard,
              EXISTS (SELECT 1 FROM dette d WHERE d.debiteur_id = a.id AND d.statut = 'ouverte') AS a_une_dette,
              ca.montant_disponible, ca.statut AS caution_statut
         FROM adhesion a
         LEFT JOIN caution ca ON ca.adhesion_id = a.id
        WHERE a.tontine_id = $1 AND a.statut <> 'parti'
        ORDER BY a.ordre_inscription`,
      [tontine.id],
    )

    // Redistribution des pénalités payées
    const { rows: caisse } = await client.query(
      `UPDATE penalite pe SET statut = 'redistribuee'
         FROM adhesion a
        WHERE a.id = pe.adhesion_id AND a.tontine_id = $1 AND pe.statut = 'payee'
        RETURNING pe.montant`,
      [tontine.id],
    )
    const totalPenalites = caisse.reduce((somme, ligne) => somme + ligne.montant, 0)
    const ponctuels = membres.filter((m) => !m.a_eu_un_retard)
    const recompenses = ponctuels.length > 0 ? ponctuels : membres // RG-22
    if (totalPenalites > 0 && recompenses.length > 0) {
      const parts = partager(totalPenalites, recompenses.length)
      for (const [i, membre] of recompenses.entries()) {
        if (parts[i] > 0) {
          await creerVersement(client, {
            tontineId: tontine.id, tourId: null, beneficiaireId: membre.utilisateur_id,
            adhesionId: membre.id, montant: parts[i], motif: 'redistribution',
          })
        }
      }
    }

    // Restitution des cautions aux membres sans dette (RG-36)
    for (const membre of membres) {
      if (!membre.a_une_dette && ['detenue', 'entamee'].includes(membre.caution_statut) && membre.montant_disponible > 0) {
        await creerVersement(client, {
          tontineId: tontine.id, tourId: null, beneficiaireId: membre.utilisateur_id,
          adhesionId: membre.id, montant: membre.montant_disponible, motif: 'restitution_caution',
        })
      }
    }

    await client.query(`UPDATE tontine SET statut = 'terminee' WHERE id = $1`, [tontine.id])
    await journaliser(client, {
      tontineId: tontine.id, action: 'fin_de_cycle',
      details: { totalPenalites, nombreRecompenses: totalPenalites > 0 ? recompenses.length : 0 },
    })
    for (const membre of membres) {
      const recompense = totalPenalites > 0 && recompenses.some((r) => r.id === membre.id)
      await notifier(client, {
        utilisateurId: membre.utilisateur_id, tontineId: tontine.id, type: 'fin_de_cycle',
        message: `La tontine « ${tontine.nom} » est terminée. ${recompense ? 'Vous recevez une part des pénalités, en récompense de votre ponctualité. ' : ''}${membre.a_une_dette ? 'Vous avez encore une dette à régler.' : 'Votre caution va vous être rendue.'}`,
        cle: `fin-de-cycle-${tontine.id}-${membre.id}`,
      })
    }
  }
  return tontines.length
}

// ---------------------------------------------------------------------
// 8. Rappels (RG-23) : 5 jours avant, la veille et le jour de la date limite.
//    Alerte de retard avec le montant de la pénalité (RG-24).
// ---------------------------------------------------------------------
async function envoyerRappels(client, aujourdhui) {
  // Les montants sont écrits avec des espaces : 10000 → "10 000"
  const montant = (colonne) => `replace(to_char(${colonne}, 'FM999,999,999'), ',', ' ')`

  const rappels = await client.query(
    `INSERT INTO notification (utilisateur_id, tontine_id, type, message, cle)
     SELECT a.utilisateur_id, tn.id, 'rappel_paiement',
            format('Rappel : votre cotisation de %s F pour « %s » est à payer %s (date limite : %s).',
                   ${montant('c.montant_du')}, tn.nom,
                   CASE t.date_limite - $1::date
                     WHEN 5 THEN 'dans 5 jours'
                     WHEN 1 THEN 'demain'
                     ELSE 'aujourd''hui' END,
                   to_char(t.date_limite, 'DD/MM/YYYY')),
            format('rappel-j%s-cotisation-%s', t.date_limite - $1::date, c.id)
       FROM cotisation c
       JOIN tour t ON t.id = c.tour_id
       JOIN tontine tn ON tn.id = t.tontine_id
       JOIN adhesion a ON a.id = c.adhesion_id
      WHERE c.statut = 'due'
        AND t.date_limite - $1::date IN (5, 1, 0)
        AND NOT EXISTS (
          SELECT 1 FROM paiement p
           WHERE p.objet = 'cotisation' AND p.objet_id = c.id
             AND p.confirme_le IS NULL AND p.rejete_le IS NULL
        )
     ON CONFLICT (cle) DO NOTHING`,
    [aujourdhui],
  )

  const alertes = await client.query(
    `INSERT INTO notification (utilisateur_id, tontine_id, type, message, cle)
     SELECT a.utilisateur_id, tn.id, 'retard',
            format('Votre cotisation de %s pour « %s » est en retard : une pénalité de %s F s''ajoute. Payez au plus vite pour éviter d''autres frais.',
                   to_char(t.mois, 'MM/YYYY'), tn.nom, ${montant('pe.montant')}),
            format('retard-penalite-%s', pe.id)
       FROM penalite pe
       JOIN tour t ON t.id = pe.tour_retard_id
       JOIN tontine tn ON tn.id = t.tontine_id
       JOIN adhesion a ON a.id = pe.adhesion_id
      WHERE pe.statut = 'due'
     ON CONFLICT (cle) DO NOTHING`,
  )

  return rappels.rowCount + alertes.rowCount
}
