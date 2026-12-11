import { test } from 'node:test'
import assert from 'node:assert/strict'
import { genererCodeChiffres, empreinteCode, empreintesEgales } from './codeReinitialisation.js'

test('le code a toujours 6 chiffres', () => {
  for (let i = 0; i < 500; i++) assert.match(genererCodeChiffres(), /^\d{6}$/)
})

test('l\'empreinte dépend du code, de l\'utilisateur et du secret', () => {
  const e = empreinteCode('482913', 7, 'secret')
  assert.ok(empreintesEgales(e, empreinteCode('482913', 7, 'secret')))
  assert.ok(!empreintesEgales(e, empreinteCode('482914', 7, 'secret')))
  assert.ok(!empreintesEgales(e, empreinteCode('482913', 8, 'secret')))
  assert.ok(!empreintesEgales(e, empreinteCode('482913', 7, 'autre')))
})
