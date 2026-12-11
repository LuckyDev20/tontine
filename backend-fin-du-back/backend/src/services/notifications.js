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
