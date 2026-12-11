import { Router } from 'express'
import { valider } from '../utils/validation.js'
import { authentifier } from '../middlewares/authentifier.js'
import { actionSensible } from '../middlewares/actionSensible.js'
import { schemaCreationTontine, schemaCode, schemaRejoindre, schemaId } from '../services/schemas.js'
import {
  creerTontine,
  apercuInvitation,
  rejoindreTontine,
  listerMesTontines,
  detailTontine,
} from '../services/tontines.js'
import { suiviDuMois } from '../services/suivi.js'
import { cederTour, listerEchanges } from '../services/echanges.js'
import { quitterTontine, designerSuppleant } from '../services/departs.js'
import { schemaSuppleant } from '../services/schemas.js'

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

// POST /api/tontines/:id/echanges — céder mon tour du mois prochain (RG-10)
routeTontines.post('/:id/echanges', actionSensible, async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.status(201).json({ echange: await cederTour(requete.utilisateurId, id) })
})

// GET /api/tontines/:id/echanges — les échanges de tours de la tontine
routeTontines.get('/:id/echanges', async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json({ echanges: await listerEchanges(requete.utilisateurId, id) })
})

// POST /api/tontines/:id/quitter — quitter la tontine (RG-38, RG-39)
routeTontines.post('/:id/quitter', actionSensible, async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json(await quitterTontine(requete.utilisateurId, id))
})

// PUT /api/tontines/:id/suppleant — désigner le suppléant (RG-31g), réservé au responsable
routeTontines.put('/:id/suppleant', async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  const { adhesionId } = valider(schemaSuppleant, requete.body)
  reponse.json(await designerSuppleant(requete.utilisateurId, id, adhesionId))
})
