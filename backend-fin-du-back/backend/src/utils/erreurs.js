// Une erreur "prévue" de l'API : on connaît le code HTTP et le message à renvoyer.
// Exemples : 400 (données invalides), 401 (non connecté), 409 (conflit, déjà existant).
export class ErreurApi extends Error {
  constructor(statut, message, details) {
    super(message)
    this.statut = statut
    this.details = details
  }
}
