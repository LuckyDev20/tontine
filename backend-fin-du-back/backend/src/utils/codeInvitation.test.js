import { test } from 'node:test'
import assert from 'node:assert/strict'
import { genererCodeInvitation, FORMAT_CODE } from './codeInvitation.js'

test('le code a 8 caractères lisibles', () => {
  for (let i = 0; i < 200; i++) {
    const code = genererCodeInvitation()
    assert.match(code, FORMAT_CODE)
    assert.doesNotMatch(code, /[01OIL]/)
  }
})

test('les codes sont différents', () => {
  const codes = new Set(Array.from({ length: 1000 }, genererCodeInvitation))
  assert.equal(codes.size, 1000)
})
