import { Router } from 'express'
import { valider } from '../utils/validation.js'
import { ErreurApi } from '../utils/erreurs.js'
import { schemaInscription, schemaConnexion } from '../services/schemas.js'
import { inscrire, connecter, trouverUtilisateur } from '../services/auth.js'
import { authentifier } from '../middlewares/authentifier.js'

export const routeAuth = Router()

// POST /api/auth/inscription — créer un compte
routeAuth.post('/inscription', async (requete, reponse) => {
  const donnees = valider(schemaInscription, requete.body)
  const resultat = await inscrire(donnees)
  reponse.status(201).json(resultat) // 201 = ressource créée
})

// POST /api/auth/connexion — se connecter
routeAuth.post('/connexion', async (requete, reponse) => {
  const donnees = valider(schemaConnexion, requete.body)
  const resultat = await connecter(donnees)
  reponse.json(resultat)
})

// GET /api/auth/moi — qui suis-je ? (route protégée : il faut un jeton)
routeAuth.get('/moi', authentifier, async (requete, reponse) => {
  const utilisateur = await trouverUtilisateur(requete.utilisateurId)
  if (!utilisateur) throw new ErreurApi(401, 'Compte introuvable')
  reponse.json({ utilisateur })
})
