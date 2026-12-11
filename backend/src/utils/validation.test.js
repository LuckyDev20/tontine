import { test } from 'node:test'
import assert from 'node:assert/strict'
import { valider } from './validation.js'
import { schemaInscription } from '../services/schemas.js'

const valide = { telephone: '70 12 34 56', nom: ' Ouedraogo ', prenom: 'Awa', motDePasse: 'tontine2026' }

test('une inscription correcte est acceptée et nettoyée', () => {
  const donnees = valider(schemaInscription, valide)
  assert.equal(donnees.telephone, '+22670123456')
  assert.equal(donnees.nom, 'Ouedraogo') // espaces retirés
})

test('un mot de passe trop court est refusé', () => {
  assert.throws(() => valider(schemaInscription, { ...valide, motDePasse: 'court' }), (erreur) => {
    assert.equal(erreur.statut, 400)
    assert.equal(erreur.details[0].champ, 'motDePasse')
    return true
  })
})

test('un numéro invalide est refusé', () => {
  assert.throws(() => valider(schemaInscription, { ...valide, telephone: '1234' }), (erreur) => erreur.statut === 400)
})

test('les champs inconnus sont ignorés', () => {
  const donnees = valider(schemaInscription, { ...valide, identite_verifiee: true })
  assert.equal(donnees.identite_verifiee, undefined)
})
