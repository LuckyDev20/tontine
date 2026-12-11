import { test } from 'node:test'
import assert from 'node:assert/strict'
import { genererCalendrier } from './calendrier.js'

const adhesions = [
  { id: 12, ordre: 3 },
  { id: 10, ordre: 1 },
  { id: 11, ordre: 2 },
]

test('un tour par membre, dans l\'ordre d\'inscription (RG-09)', () => {
  const tours = genererCalendrier({ debut: '2027-11-01', jourLimite: 10, adhesions })
  assert.deepEqual(tours, [
    { numero: 1, mois: '2027-11-01', dateLimite: '2027-11-10', beneficiaireId: 10 },
    { numero: 2, mois: '2027-12-01', dateLimite: '2027-12-10', beneficiaireId: 11 },
    { numero: 3, mois: '2028-01-01', dateLimite: '2028-01-10', beneficiaireId: 12 },
  ])
})

test('chaque membre reçoit exactement une fois (RG-08)', () => {
  const tours = genererCalendrier({ debut: '2027-01-01', jourLimite: 10, adhesions })
  const beneficiaires = tours.map((tour) => tour.beneficiaireId)
  assert.equal(new Set(beneficiaires).size, adhesions.length)
})
