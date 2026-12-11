import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatMontant, partager } from './argent.js'

test('formatMontant', () => {
  assert.equal(formatMontant(500), '500 F')
  assert.equal(formatMontant(10000), '10 000 F')
  assert.equal(formatMontant(1250000), '1 250 000 F')
})

test('partager ne perd aucun franc', () => {
  assert.deepEqual(partager(1000, 3), [334, 333, 333])
  assert.deepEqual(partager(1500, 3), [500, 500, 500])
  assert.equal(partager(1001, 7).reduce((a, b) => a + b, 0), 1001)
})
