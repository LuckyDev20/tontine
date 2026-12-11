// Met un numéro de téléphone au format international unique : +226XXXXXXXX.
// Ainsi, "70 12 34 56", "+226 70 12 34 56" et "0022670123456" désignent le même compte.
// Renvoie null si le numéro n'est pas valide.

export function normaliserTelephone(saisie) {
  if (typeof saisie !== 'string') return null

  // On enlève espaces, points, tirets et parenthèses
  let numero = saisie.replace(/[\s.\-()]/g, '')

  if (numero.startsWith('00')) numero = '+' + numero.slice(2) // 00226… → +226…
  if (/^\d{8}$/.test(numero)) numero = '+226' + numero // numéro burkinabè à 8 chiffres

  // Burkina Faso : +226 suivi de 8 chiffres
  if (numero.startsWith('+226')) {
    return /^\+226\d{8}$/.test(numero) ? numero : null
  }

  // Autres pays : + suivi de 8 à 15 chiffres (norme internationale E.164)
  return /^\+[1-9]\d{7,14}$/.test(numero) ? numero : null
}
