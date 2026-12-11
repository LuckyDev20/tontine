import { BADGES } from '../utils/statut.js'

// Petit badge coloré : Payé, En attente, À payer, En retard, Impayé
export function Badge({ statut }) {
  return <span className={`badge badge--${statut}`}>{BADGES[statut]}</span>
}
