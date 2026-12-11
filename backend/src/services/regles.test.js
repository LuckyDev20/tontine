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
