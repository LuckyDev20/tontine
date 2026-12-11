import { randomInt, createHmac, timingSafeEqual } from 'node:crypto'

// Un code à 6 chiffres, facile à dicter au téléphone : "482913"
export function genererCodeChiffres() {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

// On ne stocke jamais le code : seulement son empreinte, calculée avec une clé secrète.
// Même avec un accès à la base, on ne peut pas retrouver les codes en cours.
export function empreinteCode(code, utilisateurId, secret) {
  return createHmac('sha256', secret).update(`${utilisateurId}:${code}`).digest('hex')
}

// Comparaison "à temps constant" : elle prend toujours le même temps, que les empreintes
// diffèrent au premier ou au dernier caractère. On ne peut pas deviner le code en chronométrant.
export function empreintesEgales(a, b) {
  const tampA = Buffer.from(a, 'hex')
  const tampB = Buffer.from(b, 'hex')
  return tampA.length === tampB.length && timingSafeEqual(tampA, tampB)
}
