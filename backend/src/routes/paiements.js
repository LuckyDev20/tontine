import { Router } from 'express'
import { valider } from '../utils/validation.js'
import { authentifier } from '../middlewares/authentifier.js'
import { actionSensible } from '../middlewares/actionSensible.js'
import { schemaDeclaration, schemaRejet, schemaId } from '../services/schemas.js'
import { declarerPaiement, confirmerPaiement, rejeterPaiement, paiementsAConfirmer } from '../services/paiements.js'

export const routePaiements = Router()
routePaiements.use(authentifier)

// POST /api/paiements — déclarer un paiement (avec la référence Orange Money)
routePaiements.post('/', async (requete, reponse) => {
  const donnees = valider(schemaDeclaration, requete.body)
  reponse.status(201).json({ paiement: await declarerPaiement(requete.utilisateurId, donnees) })
})

// GET /api/paiements/a-confirmer — les paiements que je dois confirmer
routePaiements.get('/a-confirmer', async (requete, reponse) => {
  reponse.json({ paiements: await paiementsAConfirmer(requete.utilisateurId) })
})

// POST /api/paiements/:id/confirmer — j'ai bien reçu l'argent
routePaiements.post('/:id/confirmer', actionSensible, async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  reponse.json({ paiement: await confirmerPaiement(requete.utilisateurId, id) })
})

// POST /api/paiements/:id/rejeter — je n'ai pas reçu l'argent (avec un motif)
routePaiements.post('/:id/rejeter', actionSensible, async (requete, reponse) => {
  const { id } = valider(schemaId, requete.params)
  const { motif } = valider(schemaRejet, requete.body)
  reponse.json({ paiement: await rejeterPaiement(requete.utilisateurId, id, motif) })
})
