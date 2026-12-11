import { test } from 'node:test'
import assert from 'node:assert/strict'
import { raisonsRefusGarantie, calculerCommission, TAUX_COMMISSION_GARANTIE } from './regles.js'

test('un responsable expérimenté et vérifié peut créer une tontine garantie', () => {
  assert.deepEqual(raisonsRefusGarantie({ identiteVerifiee: true, nombreTontinesTerminees: 1, cagnotte: 100_000 }), [])
})

test('RG-31b : identité non vérifiée → refus', () => {
  assert.equal(raisonsRefusGarantie({ identiteVerifiee: false, nombreTontinesTerminees: 3, cagnotte: 100_000 }).length, 1)
})

test('RG-31c : aucune tontine terminée → refus', () => {
  assert.equal(raisonsRefusGarantie({ identiteVerifiee: true, nombreTontinesTerminees: 0, cagnotte: 100_000 }).length, 1)
})

test('RG-31d : cagnotte au-dessus du plafond → refus', () => {
  assert.equal(raisonsRefusGarantie({ identiteVerifiee: true, nombreTontinesTerminees: 2, cagnotte: 250_000 }).length, 1)
})

test('RG-27 : 3 % de 100 000 F = 3 000 F, le bénéficiaire reçoit 97 000 F', () => {
  const commission = calculerCommission(100_000, TAUX_COMMISSION_GARANTIE)
  assert.equal(commission, 3_000)
  assert.equal(100_000 - commission, 97_000)
})

import { calculerPenalite, estEnRetard, situationCotisation } from './regles.js'

test('RG-17 : la pénalité vaut 5 % du montant mensuel', () => {
  assert.equal(calculerPenalite(10_000), 500)
  assert.equal(calculerPenalite(25_000), 1_250)
  assert.equal(calculerPenalite(5_010), 251) // arrondi au franc
})

test('RG-16 : en retard seulement si déclaré APRÈS la date limite', () => {
  assert.equal(estEnRetard('2027-01-09T21:00:00Z', '2027-01-10'), false)
  assert.equal(estEnRetard('2027-01-10T23:59:00Z', '2027-01-10'), false) // le 10 à 23 h 59 : à temps
  assert.equal(estEnRetard('2027-01-11T00:01:00Z', '2027-01-10'), true)
})

test('situation d\'une cotisation', () => {
  const base = { dateLimite: '2027-01-10', aujourdhui: '2027-01-05', paiementEnAttente: false }
  assert.equal(situationCotisation({ ...base, statut: 'due' }), 'a_payer')
  assert.equal(situationCotisation({ ...base, statut: 'due', aujourdhui: '2027-01-11' }), 'en_retard')
  assert.equal(situationCotisation({ ...base, statut: 'due', paiementEnAttente: true }), 'en_attente_confirmation')
  assert.equal(situationCotisation({ ...base, statut: 'payee_en_retard' }), 'payee')
  assert.equal(situationCotisation({ ...base, statut: 'impayee' }), 'impayee')
})
