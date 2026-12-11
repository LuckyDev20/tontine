// Dates affichées en français.
// L'API envoie les dates sous la forme "2027-02-10" : on les lit en UTC
// pour éviter qu'un fuseau horaire les décale d'un jour.

const lire = (iso) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)

// "2027-02-10" → "10 février"
export function formaterJourMois(iso) {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(lire(iso))
}

// "2027-06-01" → "juin 2027"
export function formaterMoisAnnee(iso) {
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(lire(iso))
}

// Date et heure d'un événement (notification, paiement) : "11 déc. à 13:05"
export function formaterDateHeure(iso) {
  const date = new Date(iso)
  const jour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(date)
  const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date)
  return `${jour} à ${heure}`
}

// Date du jour au format "AAAA-MM-JJ", selon l'heure du téléphone
export function aujourdhuiIso(date = new Date()) {
  const deux = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
}

// Le mois prochain au format "AAAA-MM" (une tontine commence au plus tôt le mois prochain)
export function moisProchain(date = new Date()) {
  const suivant = new Date(date.getFullYear(), date.getMonth() + 1, 1)
  return `${suivant.getFullYear()}-${String(suivant.getMonth() + 1).padStart(2, '0')}`
}

// Nombre de jours entre aujourd'hui et une date "AAAA-MM-JJ" (négatif si elle est passée)
export function joursJusqua(iso, aujourdhui = aujourdhuiIso()) {
  const unJour = 24 * 60 * 60 * 1000
  return Math.round((lire(iso) - lire(aujourdhui)) / unJour)
}
