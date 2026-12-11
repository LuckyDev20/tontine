import { transaction } from '../db/pool.js'
import { ErreurApi } from '../utils/erreurs.js'
import { ajouterMois, dateLimite } from '../utils/dates.js'
import { formatMontant } from '../utils/argent.js'
import { notifier, journaliser } from './notifier.js'

// =====================================================================
// Départ d'un membre (RG-38, RG-39)
// =====================================================================
export async function quitterTontine(utilisateurId, tontineId) {
  return transaction(async (client) => {
    const { rows: tontines } = await client.query(`SELECT * FROM tontine WHERE id = $1 FOR UPDATE`, [tontineId])
    const tontine = tontines[0]
    const { rows: adhesions } = await client.query(
      `SELECT a.*, u.prenom FROM adhesion a JOIN utilisateur u ON u.id = a.utilisateur_id
        WHERE a.tontine_id = $1 AND a.utilisateur_id = $2`,
      [tontineId, utilisateurId],
    )
    const adhesion = adhesions[0]
    if (!tontine || !adhesion || adhesion.statut === 'parti') throw new ErreurApi(404, 'Tontine introuvable')
    if (tontine.statut === 'terminee') throw new ErreurApi(409, 'Cette tontine est terminée')

    const { rows: cautions } = await client.query(`SELECT * FROM caution WHERE adhesion_id = $1`, [adhesion.id])
    const caution = cautions[0]

    // ---- Avant le démarrage : on part librement, la caution versée est rendue ----
    if (tontine.statut === 'en_attente') {
      await client.query(`UPDATE adhesion SET statut = 'parti' WHERE id = $1`, [adhesion.id])
      await rendreCaution(client, tontine, adhesion, caution)
      await journaliser(client, { tontineId, utilisateurId, action: 'depart_avant_demarrage' })
      return { parti: true, remboursements: [] }
    }

    // ---- Tontine en cours ----
    // RG-39 : un membre qui a déjà reçu la cagnotte ne peut pas partir
    const { rows: recus } = await client.query(
      `SELECT 1 FROM tour WHERE beneficiaire_id = $1 AND statut IN ('en_cours', 'cloture')`,
      [adhesion.id],
    )
    if (recus.length > 0) {
      throw new ErreurApi(409, 'Vous avez déjà reçu la cagnotte : vous devez payer vos cotisations jusqu\'à la fin du cycle. Un mois non payé sera traité comme un impayé (caution, puis dette).')
    }

    // Il doit être en règle : cotisation du mois payée, aucune pénalité ni dette
    const { rows: obligations } = await client.query(
      `SELECT
         (SELECT count(*) FROM cotisation WHERE adhesion_id = $1 AND statut IN ('due', 'impayee'))::int AS cotisations,
         (SELECT count(*) FROM penalite WHERE adhesion_id = $1 AND statut = 'due')::int AS penalites,
         (SELECT count(*) FROM dette WHERE debiteur_id = $1 AND statut = 'ouverte')::int AS dettes`,
      [adhesion.id],
    )
    const { cotisations, penalites, dettes } = obligations[0]
    if (cotisations + penalites + dettes > 0) {
      throw new ErreurApi(409, 'Réglez d\'abord votre cotisation du mois, vos pénalités et vos dettes avant de quitter la tontine')
    }

    // 1. Le membre part ; son tour est supprimé
    await client.query(`UPDATE adhesion SET statut = 'parti' WHERE id = $1`, [adhesion.id])
    const { rows: sonTour } = await client.query(
      `UPDATE tour SET statut = 'supprime'
        WHERE beneficiaire_id = $1 AND statut = 'a_venir' RETURNING mois`,
      [adhesion.id],
    )

    // 2. Le cycle est raccourci d'un mois : les tours suivants avancent d'un mois
    if (sonTour[0]) {
      const { rows: suivants } = await client.query(
        `SELECT id, mois FROM tour WHERE tontine_id = $1 AND statut = 'a_venir' AND mois > $2 ORDER BY mois`,
        [tontineId, sonTour[0].mois],
      )
      for (const tour of suivants) {
        const nouveauMois = ajouterMois(tour.mois, -1)
        await client.query(
          `UPDATE tour SET mois = $2, date_limite = $3 WHERE id = $1`,
          [tour.id, nouveauMois, dateLimite(nouveauMois, tontine.jour_limite)],
        )
      }
    }

    // 3. Chaque membre qui a reçu la cagnotte grâce à ses cotisations lui en rembourse une (RG-38)
    const { rows: payees } = await client.query(
      `SELECT c.montant_du, c.tour_id, t.beneficiaire_id, u.utilisateur_id AS beneficiaire_utilisateur_id
         FROM cotisation c
         JOIN tour t ON t.id = c.tour_id
         JOIN adhesion u ON u.id = t.beneficiaire_id
        WHERE c.adhesion_id = $1 AND c.statut IN ('payee', 'payee_en_retard')
          AND t.beneficiaire_id <> $1`,
      [adhesion.id],
    )
    for (const cotisation of payees) {
      await client.query(
        `INSERT INTO dette (tontine_id, debiteur_id, creancier_id, montant, motif, tour_id)
         VALUES ($1, $2, $3, $4, 'remboursement_depart', $5)
         ON CONFLICT DO NOTHING`,
        [tontineId, cotisation.beneficiaire_id, utilisateurId, cotisation.montant_du, cotisation.tour_id],
      )
      await notifier(client, {
        utilisateurId: cotisation.beneficiaire_utilisateur_id, tontineId, type: 'remboursement',
        message: `${adhesion.prenom} quitte « ${tontine.nom} » avant d'avoir reçu la cagnotte. Vous devez lui rembourser la cotisation qu'il vous a versée : ${formatMontant(cotisation.montant_du)}.`,
        cle: `remboursement-depart-${adhesion.id}-${cotisation.tour_id}`,
      })
    }

    // 4. Sa caution lui est rendue ; ses échanges en cours sont annulés
    await rendreCaution(client, tontine, adhesion, caution)
    await client.query(
      `UPDATE echange SET statut = 'annule'
        WHERE statut IN ('ouvert', 'en_attente_confirmation') AND $1 IN (cedant_id, volontaire_id)`,
      [adhesion.id],
    )

    await notifier(client, {
      utilisateurId: tontine.responsable_id, tontineId, type: 'depart',
      message: `${adhesion.prenom} a quitté « ${tontine.nom} ». Le calendrier a été raccourci d'un mois.`,
      cle: `depart-${adhesion.id}`,
    })
    await journaliser(client, {
      tontineId, utilisateurId, action: 'depart',
      details: { adhesionId: adhesion.id, remboursements: payees.length },
    })
    return { parti: true, remboursements: payees.map((p) => ({ tourId: p.tour_id, montant: p.montant_du })) }
  })
}

async function rendreCaution(client, tontine, adhesion, caution) {
  if (!caution || !['detenue', 'entamee'].includes(caution.statut) || caution.montant_disponible <= 0) return
  await client.query(
    `INSERT INTO versement (tontine_id, beneficiaire_id, adhesion_concernee_id, montant, motif)
     VALUES ($1, $2, $3, $4, 'restitution_caution')
     ON CONFLICT DO NOTHING`,
    [tontine.id, adhesion.utilisateur_id, adhesion.id, caution.montant_disponible],
  )
  await notifier(client, {
    utilisateurId: tontine.responsable_id, tontineId: tontine.id, type: 'versement_a_faire',
    message: `Rendez sa caution de ${formatMontant(caution.montant_disponible)} à ${adhesion.prenom}, qui quitte « ${tontine.nom} ».`,
    cle: `restitution-caution-${adhesion.id}`,
  })
}

// =====================================================================
// Désigner le suppléant (RG-31g) : un membre actif, autre que le responsable
// =====================================================================
export async function designerSuppleant(utilisateurId, tontineId, adhesionId) {
  return transaction(async (client) => {
    const { rows } = await client.query(`SELECT * FROM tontine WHERE id = $1 FOR UPDATE`, [tontineId])
    const tontine = rows[0]
    if (!tontine || tontine.responsable_id !== utilisateurId) throw new ErreurApi(404, 'Tontine introuvable')

    const { rows: adhesions } = await client.query(
      `SELECT a.utilisateur_id, a.statut, u.prenom FROM adhesion a JOIN utilisateur u ON u.id = a.utilisateur_id
        WHERE a.id = $1 AND a.tontine_id = $2`,
      [adhesionId, tontineId],
    )
    const membre = adhesions[0]
    if (!membre || membre.statut !== 'actif') throw new ErreurApi(400, 'Le suppléant doit être un membre actif de la tontine')
    if (membre.utilisateur_id === utilisateurId) throw new ErreurApi(400, 'Le suppléant doit être une autre personne que le responsable')

    await client.query(`UPDATE tontine SET suppleant_id = $2 WHERE id = $1`, [tontineId, membre.utilisateur_id])
    await notifier(client, {
      utilisateurId: membre.utilisateur_id, tontineId, type: 'suppleant',
      message: `Vous êtes désigné(e) suppléant(e) de « ${tontine.nom} » : vous pourrez reprendre la gestion si le responsable ne répond plus.`,
    })
    await journaliser(client, { tontineId, utilisateurId, action: 'suppleant_designe', details: { adhesionId } })
    return { suppleant: { adhesionId, prenom: membre.prenom } }
  })
}
