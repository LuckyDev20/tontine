import { aujourdhuiIso } from './dates.js'

// Les 5 badges de la maquette (composant « Badge statut » dans Figma)
export const BADGES = {
  paye: 'Payé',
  en_attente: 'En attente',
  a_payer: 'À payer',
  en_retard: 'En retard',
  impaye: 'Impayé',
}

// Quel badge afficher pour MA cotisation du mois dans une tontine ?
// Renvoie null si je n'ai rien à payer ce mois-ci (pas membre, tontine pas démarrée…).
export function statutDeMaCotisation(tontine, aujourdhui = aujourdhuiIso()) {
  switch (tontine.ma_cotisation_statut) {
    case 'payee':
    case 'payee_en_retard':
      return 'paye'
    case 'impayee':
      return 'impaye'
    case 'due':
      // déclarée sur Orange Money, mais pas encore confirmée par le bénéficiaire
      if (tontine.ma_cotisation_declaree) return 'en_attente'
      // les dates "AAAA-MM-JJ" se comparent directement comme du texte
      return aujourdhui > tontine.date_limite ? 'en_retard' : 'a_payer'
    default:
      return null
  }
}

export const LIBELLES_OBJET = {
  cotisation: 'Cotisation',
  penalite: 'Pénalité',
  caution: 'Caution',
  dette: 'Remboursement de dette',
  versement: 'Versement',
}

export const LIBELLES_MOYEN = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  carte: 'Carte',
  especes: 'Espèces',
}

// La "situation" calculée par le backend (suivi du mois) → le badge à afficher
export const BADGE_DE_SITUATION = {
  a_payer: 'a_payer',
  en_retard: 'en_retard',
  en_attente_confirmation: 'en_attente',
  payee: 'paye',
  impayee: 'impaye',
}

// Badge de la caution (RG-32, RG-33)
export function badgeCaution(membre) {
  if (membre.statut_caution === 'detenue' || membre.statut_caution === 'rendue') return 'paye'
  if (membre.caution_paiement_en_attente) return 'en_attente'
  return 'a_payer'
}
