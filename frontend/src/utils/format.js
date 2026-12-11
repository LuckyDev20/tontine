// Fonctions d'affichage et de saisie, sans React : faciles à tester.

// "70123456" → "70 12 34 56" (8 chiffres au plus, comme au Burkina Faso)
export function formaterTelephone(saisie) {
  const chiffres = saisie.replace(/\D/g, '').slice(0, 8)
  return chiffres.replace(/(\d{2})(?=\d)/g, '$1 ')
}

// Numéro complet envoyé à l'API : "70 12 34 56" → "+22670123456"
export function telephoneComplet(saisie) {
  return `+226${saisie.replace(/\D/g, '')}`
}

// "482913" → "482 913"
export function formaterCode(saisie) {
  const chiffres = saisie.replace(/\D/g, '').slice(0, 6)
  return chiffres.length > 3 ? `${chiffres.slice(0, 3)} ${chiffres.slice(3)}` : chiffres
}

// 25000 → "25 000 F"
export function formaterMontant(montant) {
  return `${new Intl.NumberFormat('fr-FR').format(montant)} F`
}

// Retrouve le code dans ce que l'utilisateur colle : le lien entier ou juste le code
export function extraireCode(saisie) {
  const texte = saisie.trim()
  const depuisLien = texte.match(/rejoindre\/([A-Za-z0-9]{8})/)
  if (depuisLien) return depuisLien[1].toUpperCase()
  return /^[A-Za-z0-9]{8}$/.test(texte) ? texte.toUpperCase() : null
}

// "+22670123456" → "70 12 34 56" (numéro burkinabè) ; les autres numéros restent tels quels
export function afficherTelephone(numero) {
  if (!numero) return ''
  return numero.startsWith('+226') ? formaterTelephone(numero.slice(4)) : numero
}

// Lien qui ouvre WhatsApp sur la conversation avec ce numéro, avec un message prérempli
export function lienWhatsApp(numero, texte) {
  return `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(texte)}`
}
