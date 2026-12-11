// Toutes les requêtes vers le backend passent par ce fichier.
// Avantage : le jeton, les erreurs et les coupures réseau sont gérés à un seul endroit.

const CLE_JETON = 'etontine.jeton'

// Le jeton est gardé dans le navigateur pour rester connecté (90 jours, RG-40).
// localStorage peut être indisponible (navigation privée…) : d'où les try/catch.
export const jeton = {
  lire() {
    try { return localStorage.getItem(CLE_JETON) } catch { return null }
  },
  ecrire(valeur) {
    try { localStorage.setItem(CLE_JETON, valeur) } catch { /* tant pis : session limitée à l'onglet */ }
  },
  effacer() {
    try { localStorage.removeItem(CLE_JETON) } catch { /* rien à faire */ }
  },
}

// Erreur renvoyée par l'API, avec son code HTTP et, si besoin, le détail par champ
export class ErreurApi extends Error {
  constructor(statut, message, details) {
    super(message)
    this.statut = statut
    this.details = details ?? []
  }

  // { telephone: 'Numéro de téléphone invalide', ... } pour afficher l'erreur sous chaque champ
  parChamp() {
    return Object.fromEntries(this.details.map((d) => [d.champ, d.message]))
  }
}

// Événement envoyé quand le serveur refuse le jeton (expiré, mot de passe changé…)
export const EVENEMENT_DECONNEXION = 'etontine:deconnexion'

export async function api(chemin, { methode = 'GET', corps } = {}) {
  const entetes = { 'Content-Type': 'application/json' }
  const jetonActuel = jeton.lire()
  if (jetonActuel) entetes.Authorization = `Bearer ${jetonActuel}`

  let reponse
  try {
    reponse = await fetch(`/api${chemin}`, {
      method: methode,
      headers: entetes,
      body: corps === undefined ? undefined : JSON.stringify(corps),
    })
  } catch {
    // fetch échoue seulement si le serveur est injoignable (pas de réseau, serveur arrêté)
    throw new ErreurApi(0, 'Impossible de joindre le serveur. Vérifiez votre connexion internet.')
  }

  const donnees = await reponse.json().catch(() => ({}))

  if (!reponse.ok) {
    // Jeton refusé : on ferme la session partout dans l'application
    if (reponse.status === 401 && jetonActuel) {
      jeton.effacer()
      window.dispatchEvent(new Event(EVENEMENT_DECONNEXION))
    }
    throw new ErreurApi(reponse.status, donnees.erreur ?? 'Une erreur est survenue, réessayez.', donnees.details)
  }
  return donnees
}
