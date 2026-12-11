import { ErreurApi } from '../utils/erreurs.js'

// Commission d'une tontine garantie, en points de base : 300 = 3 % (RG-27)
export const TAUX_COMMISSION_GARANTIE = 300

// Cagnotte maximale pour une tontine garantie, au début (RG-31d, plafond à affiner)
export const PLAFOND_CAGNOTTE_GARANTIE = 200_000

// Vérifie qu'un responsable a le droit de créer une tontine garantie (RG-31b à RG-31d).
// Renvoie la liste des raisons de refus (vide si c'est autorisé).
export function raisonsRefusGarantie({ identiteVerifiee, nombreTontinesTerminees, cagnotte }) {
  const raisons = []
  if (!identiteVerifiee) {
    raisons.push('Votre identité doit être vérifiée pour créer une tontine garantie.')
  }
  if (nombreTontinesTerminees < 1) {
    raisons.push('Vous devez d\'abord mener une tontine simple jusqu\'au bout avant de créer une tontine garantie.')
  }
  if (cagnotte > PLAFOND_CAGNOTTE_GARANTIE) {
    raisons.push(`La cagnotte d'une tontine garantie ne peut pas dépasser ${PLAFOND_CAGNOTTE_GARANTIE.toLocaleString('fr-FR')} F pour le moment.`)
  }
  return raisons
}

export function verifierDroitGarantie(situation) {
  const raisons = raisonsRefusGarantie(situation)
  if (raisons.length > 0) {
    throw new ErreurApi(403, 'Vous ne pouvez pas encore créer de tontine garantie', raisons.map((message) => ({ champ: 'type', message })))
  }
}

// Montant de la commission pour une cagnotte donnée (RG-27) : 100 000 F à 3 % → 3 000 F
export function calculerCommission(cagnotte, tauxPointsDeBase) {
  return Math.round((cagnotte * tauxPointsDeBase) / 10_000)
}

// Pénalité de retard : 5 % du montant mensuel (RG-17). 10 000 F → 500 F
export const TAUX_PENALITE = 500 // points de base

export function calculerPenalite(montantMensuel) {
  return Math.round((montantMensuel * TAUX_PENALITE) / 10_000)
}

// Un paiement est en retard s'il a été DÉCLARÉ après la date limite (RG-16).
// On retient la date de déclaration, prouvée par la référence Orange Money, et non celle
// de la confirmation : un membre qui paie le 9 ne doit pas être pénalisé parce que
// le bénéficiaire a confirmé le 12.
export function estEnRetard(dateDeclarationIso, dateLimiteIso) {
  return dateDeclarationIso.slice(0, 10) > dateLimiteIso
}

// Situation d'une cotisation, telle qu'on l'affiche au membre et au responsable
export function situationCotisation({ statut, paiementEnAttente, dateLimite, aujourdhui }) {
  if (statut === 'payee' || statut === 'payee_en_retard') return 'payee'
  if (paiementEnAttente) return 'en_attente_confirmation'
  if (statut === 'impayee') return 'impayee'
  return aujourdhui > dateLimite ? 'en_retard' : 'a_payer'
}
