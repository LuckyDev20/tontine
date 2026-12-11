import { pool } from '../db/pool.js'

export async function mesNotifications(utilisateurId) {
  const { rows } = await pool.query(
    `SELECT id, tontine_id, type, message, lue, cree_le
       FROM notification WHERE utilisateur_id = $1
      ORDER BY cree_le DESC LIMIT 50`,
    [utilisateurId],
  )
  return rows
}

export async function marquerToutesLues(utilisateurId) {
  const { rowCount } = await pool.query(
    `UPDATE notification SET lue = true WHERE utilisateur_id = $1 AND NOT lue`,
    [utilisateurId],
  )
  return rowCount
}

// Les chiffres des pastilles de la barre de navigation
export async function compteurs(utilisateurId) {
  const { rows } = await pool.query(
    `SELECT (SELECT count(*)::int FROM notification WHERE utilisateur_id = $1 AND NOT lue) AS notifications_non_lues,
            (SELECT count(*)::int
               FROM paiement p JOIN tontine tn ON tn.id = p.tontine_id
              WHERE p.confirme_le IS NULL AND p.rejete_le IS NULL
                AND $1 IN (p.destinataire_id, tn.responsable_id, tn.suppleant_id)) AS paiements_a_confirmer`,
    [utilisateurId],
  )
  return rows[0]
}
