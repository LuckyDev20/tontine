import { Router } from 'express'
import { valider } from '../utils/validation.js'
import { authentifier } from '../middlewares/authentifier.js'
import { actionSensible } from '../middlewares/actionSensible.js'
import { schemaId } from '../services/schemas.js'
import { seProposer, confirmerEchange, annulerEchange } from '../services/echanges.js'

export const routeEchanges = Router()
routeEchanges.use(authentifier)

// POST /api/echanges/:id/volontaire — je me porte volontaire (RG-11, RG-13)
routeEchanges.post('/:id/volontaire', async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json({ echange: await seProposer(requete.utilisateurId, id) })
})

// POST /api/echanges/:id/confirmer — le responsable confirme : les tours sont échangés (RG-12)
routeEchanges.post('/:id/confirmer', actionSensible, async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json({ echange: await confirmerEchange(requete.utilisateurId, id) })
})

// POST /api/echanges/:id/annuler — annuler (le membre qui cède, ou le responsable)
routeEchanges.post('/:id/annuler', async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json({ echange: await annulerEchange(requete.utilisateurId, id) })
})
