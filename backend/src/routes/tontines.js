import { Router } from 'express'
import { valider } from '../utils/validation.js'
import { authentifier } from '../middlewares/authentifier.js'
import { schemaCreationTontine, schemaCode, schemaRejoindre, schemaId } from '../services/schemas.js'
import {
  creerTontine,
  apercuInvitation,
  rejoindreTontine,
  listerMesTontines,
  detailTontine,
} from '../services/tontines.js'
import { suiviDuMois } from '../services/suivi.js'

export const routeTontines = Router()

// Toutes les routes des tontines exigent d'être connecté
routeTontines.use(authentifier)

// GET /api/tontines — mes tontines
routeTontines.get('/', async (requete, reponse) => {
  reponse.json({ tontines: await listerMesTontines(requete.utilisateurId) })
})

// POST /api/tontines — créer une tontine
routeTontines.post('/', async (requete, reponse) => {
  const donnees = valider(schemaCreationTontine, requete.body)
  const tontine = await creerTontine(requete.utilisateurId, donnees)
  reponse.status(201).json({ tontine })
})

// GET /api/tontines/invitation/:code — voir une tontine avant de la rejoindre
routeTontines.get('/invitation/:code', async (requete, reponse) => {
  const { code } = valider(schemaCode, requete.params)
  reponse.json({ tontine: await apercuInvitation(code) })
})

// POST /api/tontines/rejoindre — rejoindre avec le code et l'engagement accepté
routeTontines.post('/rejoindre', async (requete, reponse) => {
  const { code } = valider(schemaRejoindre, requete.body)
  const resultat = await rejoindreTontine(requete.utilisateurId, code)
  reponse.status(201).json(resultat)
})

// GET /api/tontines/:id — détail d'une tontine (membres, calendrier)
routeTontines.get('/:id', async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json(await detailTontine(requete.utilisateurId, id))
})

// GET /api/tontines/:id/suivi — suivi des paiements du mois en cours
routeTontines.get('/:id/suivi', async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json(await suiviDuMois(requete.utilisateurId, id))
})
