// Outils de dates. On manipule les mois sous forme de texte "AAAA-MM-01" pour éviter
// tout problème de fuseau horaire.

// Ajoute n mois à "AAAA-MM-01" (n peut valoir 0)
export function ajouterMois(moisIso, n) {
  const [annee, mois] = moisIso.split('-').map(Number)
  const total = annee * 12 + (mois - 1) + n
  const nouvelleAnnee = Math.floor(total / 12)
  const nouveauMois = (total % 12) + 1
  return `${nouvelleAnnee}-${String(nouveauMois).padStart(2, '0')}-01`
}

// Premier jour du mois suivant une date (par défaut : aujourd'hui, en heure de Ouagadougou = GMT)
export function premierDuMoisSuivant(date = new Date()) {
  const moisCourant = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`
  return ajouterMois(moisCourant, 1)
}

// Date limite de paiement d'un mois : "AAAA-MM-JJ" (RG-06)
export function dateLimite(moisIso, jour) {
  return `${moisIso.slice(0, 8)}${String(jour).padStart(2, '0')}`
}

// Le plus tardif de deux mois "AAAA-MM-01" (la comparaison de textes suffit avec ce format)
export function plusTardif(a, b) {
  return a > b ? a : b
}

// Date du jour "AAAA-MM-JJ", en heure de Ouagadougou (GMT)
export function aujourdhuiIso(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

// Ajoute n jours à "AAAA-MM-JJ"
export function ajouterJours(dateIso, n) {
  const date = new Date(`${dateIso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + n)
  return date.toISOString().slice(0, 10)
}

// "2027-01-11" → "11/01/2027"
export function formatDate(dateIso) {
  const [annee, mois, jour] = dateIso.slice(0, 10).split('-')
  return `${jour}/${mois}/${annee}`
}
