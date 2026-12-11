// Crée une notification. Avec une "cle", elle n'est jamais envoyée deux fois.
export function notifier(client, { utilisateurId, tontineId = null, type, message, cle = null }) {
  return client.query(
    `INSERT INTO notification (utilisateur_id, tontine_id, type, message, cle)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (cle) DO NOTHING`,
    [utilisateurId, tontineId, type, message, cle],
  )
}

export function journaliser(client, { tontineId = null, utilisateurId = null, action, details = {} }) {
  return client.query(
    `INSERT INTO journal (tontine_id, utilisateur_id, action, details) VALUES ($1, $2, $3, $4)`,
    [tontineId, utilisateurId, action, details],
  )
}
