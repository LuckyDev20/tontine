import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normaliserTelephone } from './telephone.js'

test('accepte les différentes façons d\'écrire un numéro burkinabè', () => {
  assert.equal(normaliserTelephone('70123456'), '+22670123456')
  assert.equal(normaliserTelephone('70 12 34 56'), '+22670123456')
  assert.equal(normaliserTelephone('+226 70 12 34 56'), '+22670123456')
  assert.equal(normaliserTelephone('0022670123456'), '+22670123456')
  assert.equal(normaliserTelephone('70.12.34.56'), '+22670123456')
})

test('accepte un numéro étranger au format international', () => {
  assert.equal(normaliserTelephone('+212 6 12 34 56 78'), '+212612345678')
})

test('refuse les numéros invalides', () => {
  assert.equal(normaliserTelephone('1234'), null)
  assert.equal(normaliserTelephone('+226 70 12 34'), null)
  assert.equal(normaliserTelephone('abcdefgh'), null)
  assert.equal(normaliserTelephone(''), null)
  assert.equal(normaliserTelephone(undefined), null)
})
