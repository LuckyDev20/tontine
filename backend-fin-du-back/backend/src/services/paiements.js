import { pool, transaction } from '../db/pool.js'
import { ErreurApi } from '../utils/erreurs.js'
import { calculerPenalite, estEnRetard } from './regles.js'

// =====================================================================
// Paiements (section 5 du cahier des charges)
// L'application ne touche jamais l'argent : le membre paie avec Orange Money,
// puis DÉCLARE son paiement avec la référence de la transaction.
// Le destinataire (ou le responsable) CONFIRME l'avoir reçu, ou le REFUSE.
// =====================================================================

// Ce que l'on peut payer, et à qui :
// - cotisation → au bénéficiaire du mois (tant que le mois n'est pas traité comme impayé)
// - pénalité et caution (ou sa reconstitution) → au responsable, qui les garde jusqu'à la fin du cycle
// - dette → à son créancier (responsable, bénéficiaire, ou membre parti)
// - versement → payé PAR le responsable (ou le suppléant) au membre concerné
const DETTES = {
  cotisation: `
    SELECT c.id, c.montant_du AS montant, c.statut = 'due' AS payable,
           a.utilisateur_id AS debiteur_id, b.utilisateur_id AS destinataire_id, t.tontine_id
      FROM cotisation c
      JOIN adhesion a ON a.id = c.adhesion_id
      JOIN tour t ON t.id = c.tour_id
      JOIN adhesion b ON b.id = t.beneficiaire_id
     WHERE c.id = $1`,
  penalite: `
    SELECT pe.id, pe.montant, pe.statut = 'due' AS payable,
           a.utilisateur_id AS debiteur_id, tn.responsable_id AS destinataire_id, tn.id AS tontine_id
      FROM penalite pe
      JOIN adhesion a ON a.id = pe.adhesion_id
      JOIN tontine tn ON tn.id = a.tontine_id
     WHERE pe.id = $1`,
  caution: `
    SELECT ca.id, ca.montant - ca.montant_disponible AS montant, ca.statut IN ('a_verser', 'entamee') AS payable,
           a.utilisateur_id AS debiteur_id, tn.responsable_id AS destinataire_id, tn.id AS tontine_id
      FROM caution ca
      JOIN adhesion a ON a.id = ca.adhesion_id
      JOIN tontine tn ON tn.id = a.tontine_id
     WHERE ca.id = $1`,
  dette: `
    SELECT d.id, d.montant, d.statut = 'ouverte' AS payable,
           a.utilisateur_id AS debiteur_id, d.creancier_id AS destinataire_id, d.tontine_id
      FROM dette d
      JOIN adhesion a ON a.id = d.debiteur_id
     WHERE d.id = $1`,
  versement: `
    SELECT v.id, v.montant, v.statut = 'a_verser' AS payable,
           tn.responsable_id AS debiteur_id, tn.suppleant_id AS debiteur_suppleant_id,
           v.beneficiaire_id AS destinataire_id, v.tontine_id
      FROM versement v
      JOIN tontine tn ON tn.id = v.tontine_id
     WHERE v.id = $1`,
}

// ---------------------------------------------------------------------------
// Déclarer un paiement
// ---------------------------------------------------------------------------
export async function declarerPaiement(utilisateurId, { objet, objetId, moyen, reference }) {
  return transaction(async (client) => {
    const { rows } = await client.query(DETTES[objet], [objetId])
    const dette = rows[0]

    // On ne peut déclarer que ses propres paiements (un versement : le responsable ou le suppléant)
    const estDebiteur = dette && [dette.debiteur_id, dette.debiteur_suppleant_id].includes(utilisateurId)
    if (!estDebiteur) {
      throw new ErreurApi(404, 'Paiement introuvable')
    }
    if (!dette.payable) throw new ErreurApi(409, 'Cette somme est déjà réglée')

    let paiement
    try {
      const resultat = await client.query(
        `INSERT INTO paiement (tontine_id, payeur_id, destinataire_id, objet, objet_id, montant, moyen, reference_transaction)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [dette.tontine_id, utilisateurId, dette.destinataire_id, objet, objetId, dette.montant, moyen, reference ?? null],
      )
      paiement = resultat.rows[0]
    } catch (erreur) {
      if (erreur.constraint === 'paiement_moyen_reference_transaction_key') {
        throw new ErreurApi(409, 'Cette référence de transaction a déjà été utilisée', [
          { champ: 'reference', message: 'Vérifiez la référence reçue par SMS après votre paiement' },
        ])
      }
      if (erreur.constraint === 'paiement_un_seul_en_attente') {
        throw new ErreurApi(409, 'Un paiement est déjà en attente de confirmation pour cette somme')
      }
      throw erreur
    }

    await journaliser(client, paiement, utilisateurId, 'paiement_declare')

    // Si on se paie soi-même (le bénéficiaire du mois paie sa propre cotisation,
    // ou un responsable participant paie sa caution), il n'y a personne d'autre pour confirmer.
    if (dette.destinataire_id === utilisateurId) {
      paiement = await confirmer(client, paiement, utilisateurId)
    }
    return paiement
  })
}

// ---------------------------------------------------------------------------
// Confirmer ou refuser un paiement déclaré
// ---------------------------------------------------------------------------
export async function confirmerPaiement(utilisateurId, paiementId) {
  return transaction(async (client) => {
    const paiement = await paiementATraiter(client, utilisateurId, paiementId)
    return confirmer(client, paiement, utilisateurId)
  })
}

export async function rejeterPaiement(utilisateurId, paiementId, motif) {
  return transaction(async (client) => {
    const paiement = await paiementATraiter(client, utilisateurId, paiementId)
    const { rows } = await client.query(
      `UPDATE paiement SET rejete_le = now(), motif_rejet = $2 WHERE id = $1 RETURNING *`,
      [paiement.id, motif],
    )
    await journaliser(client, rows[0], utilisateurId, 'paiement_rejete')
    await client.query(
      `INSERT INTO notification (utilisateur_id, tontine_id, type, message)
       VALUES ($1, $2, 'paiement_rejete', $3)`,
      [paiement.payeur_id, paiement.tontine_id,
        `Votre paiement de ${paiement.montant} F (réf. ${paiement.reference_transaction ?? '—'}) a été refusé : ${motif}`],
    )
    return rows[0]
  })
}

// Vérifie qu'un paiement est en attente, et que l'utilisateur a le droit de le traiter :
// le destinataire, le responsable ou le suppléant de la tontine.
async function paiementATraiter(client, utilisateurId, paiementId) {
  const { rows } = await client.query(
    `SELECT p.*, tn.responsable_id, tn.suppleant_id
       FROM paiement p JOIN tontine tn ON tn.id = p.tontine_id
      WHERE p.id = $1
      FOR UPDATE OF p`,
    [paiementId],
  )
  const paiement = rows[0]
  const autorise = paiement && [paiement.destinataire_id, paiement.responsable_id, paiement.suppleant_id].includes(utilisateurId)
  if (!autorise) throw new ErreurApi(404, 'Paiement introuvable')
  if (paiement.confirme_le || paiement.rejete_le) throw new ErreurApi(409, 'Ce paiement a déjà été traité')
  return paiement
}

// Confirme le paiement, puis met à jour ce qu'il règle
async function confirmer(client, paiement, utilisateurId) {
  const { rows } = await client.query(
    `UPDATE paiement SET confirme_le = now(), confirme_par = $2 WHERE id = $1 RETURNING *`,
    [paiement.id, utilisateurId],
  )
  const confirme = rows[0]

  if (confirme.objet === 'cotisation') await reglerCotisation(client, confirme)
  if (confirme.objet === 'penalite') {
    const { rows: penalites } = await client.query(
      `UPDATE penalite SET statut = 'payee' WHERE id = $1 RETURNING adhesion_id`,
      [confirme.objet_id],
    )
    await reactiverSiEnRegle(client, penalites[0].adhesion_id)
  }
  if (confirme.objet === 'caution') {
    const { rows: cautions } = await client.query(
      `UPDATE caution SET statut = 'detenue', montant_disponible = montant WHERE id = $1 RETURNING adhesion_id`,
      [confirme.objet_id],
    )
    await reactiverSiEnRegle(client, cautions[0].adhesion_id)
  }
  if (confirme.objet === 'dette') {
    const { rows: dettes } = await client.query(
      `UPDATE dette SET statut = 'reglee', reglee_le = now() WHERE id = $1 RETURNING debiteur_id`,
      [confirme.objet_id],
    )
    await reactiverSiEnRegle(client, dettes[0].debiteur_id)
  }
  if (confirme.objet === 'versement') {
    const { rows: versements } = await client.query(
      `UPDATE versement SET statut = 'verse', verse_le = now() WHERE id = $1 RETURNING motif, adhesion_concernee_id`,
      [confirme.objet_id],
    )
    // Caution rendue en fin de cycle ou au départ
    if (versements[0].motif === 'restitution_caution') {
      await client.query(
        `UPDATE caution SET statut = 'rendue', montant_disponible = 0 WHERE adhesion_id = $1`,
        [versements[0].adhesion_concernee_id],
      )
    }
  }

  await journaliser(client, confirme, utilisateurId, 'paiement_confirme')
  return confirme
}

async function reglerCotisation(client, paiement) {
  const { rows } = await client.query(
    `SELECT c.id, c.adhesion_id, c.tour_id, t.date_limite, tn.montant_mensuel
       FROM cotisation c
       JOIN tour t ON t.id = c.tour_id
       JOIN tontine tn ON tn.id = t.tontine_id
      WHERE c.id = $1`,
    [paiement.objet_id],
  )
  const cotisation = rows[0]
  const enRetard = estEnRetard(paiement.declare_le.toISOString(), cotisation.date_limite)

  await client.query(
    `UPDATE cotisation SET statut = $2 WHERE id = $1`,
    [cotisation.id, enRetard ? 'payee_en_retard' : 'payee'],
  )

  // Paiement tardif : pénalité de 5 % (RG-16, RG-17), si les tâches du jour ne l'ont pas déjà créée
  if (enRetard) {
    await client.query(
      `INSERT INTO penalite (adhesion_id, tour_retard_id, montant) VALUES ($1, $2, $3)
       ON CONFLICT (adhesion_id, tour_retard_id) DO NOTHING`,
      [cotisation.adhesion_id, cotisation.tour_id, calculerPenalite(cotisation.montant_mensuel)],
    )
  }

  // Toutes les cotisations du mois sont réglées : la cagnotte est complète
  await client.query(
    `UPDATE tour SET cagnotte_remise_le = now()
      WHERE id = $1 AND cagnotte_remise_le IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM cotisation
           WHERE tour_id = $1 AND statut NOT IN ('payee', 'payee_en_retard')
        )`,
    [cotisation.tour_id],
  )
}

// Un membre suspendu redevient actif dès qu'il est en règle :
// plus aucune dette, plus aucune pénalité due, et sa caution est complète (RG-34)
async function reactiverSiEnRegle(client, adhesionId) {
  await client.query(
    `UPDATE adhesion a SET statut = 'actif'
      WHERE a.id = $1 AND a.statut = 'suspendu'
        AND NOT EXISTS (SELECT 1 FROM dette d WHERE d.debiteur_id = a.id AND d.statut = 'ouverte')
        AND NOT EXISTS (SELECT 1 FROM penalite pe WHERE pe.adhesion_id = a.id AND pe.statut = 'due')
        AND NOT EXISTS (SELECT 1 FROM caution ca WHERE ca.adhesion_id = a.id AND ca.statut IN ('a_verser', 'entamee'))`,
    [adhesionId],
  )
}

function journaliser(client, paiement, utilisateurId, action) {
  return client.query(
    `INSERT INTO journal (tontine_id, utilisateur_id, action, details) VALUES ($1, $2, $3, $4)`,
    [paiement.tontine_id, utilisateurId, action,
      { paiementId: paiement.id, objet: paiement.objet, objetId: paiement.objet_id, montant: paiement.montant }],
  )
}

// ---------------------------------------------------------------------------
// Les paiements que j'ai à confirmer (en tant que destinataire ou responsable)
// ---------------------------------------------------------------------------
export async function paiementsAConfirmer(utilisateurId) {
  const { rows } = await pool.query(
    `SELECT p.id, p.objet, p.montant, p.moyen, p.reference_transaction, p.declare_le,
            tn.id AS tontine_id, tn.nom AS tontine_nom,
            u.prenom AS payeur_prenom, u.nom AS payeur_nom
       FROM paiement p
       JOIN tontine tn ON tn.id = p.tontine_id
       JOIN utilisateur u ON u.id = p.payeur_id
      WHERE p.confirme_le IS NULL AND p.rejete_le IS NULL
        AND $1 IN (p.destinataire_id, tn.responsable_id, tn.suppleant_id)
      ORDER BY p.declare_le`,
    [utilisateurId],
  )
  return rows
}
