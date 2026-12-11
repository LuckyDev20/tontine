import { randomInt } from 'node:crypto'

// Lettres et chiffres faciles à lire et à dicter au téléphone :
// on retire 0/O et 1/I/L, qui se confondent.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const LONGUEUR = 8

// Génère un code d'invitation aléatoire, par exemple "K7MX4QRA".
// randomInt (module crypto) est imprévisible, contrairement à Math.random :
// on ne peut pas deviner les codes des autres tontines.
export function genererCodeInvitation() {
  let code = ''
  for (let i = 0; i < LONGUEUR; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)]
  }
  return code
}

export const FORMAT_CODE = new RegExp(`^[${ALPHABET}]{${LONGUEUR}}$`)
