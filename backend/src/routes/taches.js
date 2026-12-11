import { Router } from 'express'
import { timingSafeEqual } from 'node:crypto'
import { config } from '../config.js'
import { executerTachesDuJour } from '../services/cycle.js'
import { aujourdhuiIso } from '../utils/dates.js'
import { ErreurApi } from '../utils/erreurs.js'

export const routeTaches = Router()

// Compare deux textes en temps constant : on ne peut pas deviner la clé
// en mesurant le temps de réponse caractère par caractère.
function clesEgales(a, b) {
  const tamponA = Buffer.from(a)
  const tamponB = Buffer.from(b)
  return tamponA.length === tamponB.length && timingSafeEqual(tamponA, tamponB)
}

// POST /api/taches — lance les tâches du jour (ouvrir le mois, retards, rappels…)
// Appelée chaque jour par GitHub Actions, car le serveur gratuit s'endort et son
// planificateur interne ne tourne alors plus. Les tâches sont idempotentes :
// les relancer plusieurs fois le même jour ne crée pas de doublons.
routeTaches.post('/', async (requete, reponse) => {
  // Sans clé configurée, la route n'existe pas
  if (!config.tachesCle) throw new ErreurApi(404, 'Route introuvable')

  const [type, cle] = (requete.headers.authorization ?? '').split(' ')
  if (type !== 'Bearer' || !cle || !clesEgales(cle, config.tachesCle)) {
    throw new ErreurApi(401, 'Clé invalide')
  }

  const date = aujourdhuiIso()
  reponse.json({ date, bilan: await executerTachesDuJour(date) })
})
