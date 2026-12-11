import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ajouterMois, premierDuMoisSuivant, dateLimite, plusTardif } from './dates.js'

test('ajouterMois passe correctement d\'une année à l\'autre', () => {
  assert.equal(ajouterMois('2027-01-01', 0), '2027-01-01')
  assert.equal(ajouterMois('2027-01-01', 1), '2027-02-01')
  assert.equal(ajouterMois('2027-11-01', 2), '2028-01-01')
  assert.equal(ajouterMois('2027-12-01', 13), '2029-01-01')
})

test('premierDuMoisSuivant', () => {
  assert.equal(premierDuMoisSuivant(new Date('2026-12-11T10:00:00Z')), '2027-01-01')
  assert.equal(premierDuMoisSuivant(new Date('2027-03-31T23:59:00Z')), '2027-04-01')
})

test('dateLimite au 10 du mois', () => {
  assert.equal(dateLimite('2027-02-01', 10), '2027-02-10')
  assert.equal(dateLimite('2027-02-01', 5), '2027-02-05')
})

test('plusTardif', () => {
  assert.equal(plusTardif('2027-01-01', '2027-03-01'), '2027-03-01')
  assert.equal(plusTardif('2027-05-01', '2027-03-01'), '2027-05-01')
})

import { aujourdhuiIso } from './dates.js'

test('aujourdhuiIso', () => {
  assert.equal(aujourdhuiIso(new Date('2027-01-11T23:30:00Z')), '2027-01-11')
})

import { ajouterJours, formatDate } from './dates.js'

test('ajouterJours passe d\'un mois à l\'autre', () => {
  assert.equal(ajouterJours('2027-01-30', 3), '2027-02-02')
  assert.equal(ajouterJours('2027-02-28', 1), '2027-03-01')
})

test('formatDate', () => {
  assert.equal(formatDate('2027-01-11'), '11/01/2027')
})

test('ajouterMois accepte un nombre négatif', () => {
  assert.equal(ajouterMois('2027-01-01', -1), '2026-12-01')
  assert.equal(ajouterMois('2027-05-01', -1), '2027-04-01')
})
