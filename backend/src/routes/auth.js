import { Router } from 'express'
import { valider } from '../utils/validation.js'
import { ErreurApi } from '../utils/erreurs.js'
import { schemaInscription, schemaConnexion, schemaCodeResponsable, schemaDemandeEmail, schemaValidationCode } from '../services/schemas.js'
import { inscrire, connecter, trouverUtilisateur } from '../services/auth.js'
import { codeParResponsable, codeParEmail, validerCode } from '../services/reinitialisation.js'
import { droitsUtilisateur } from '../services/tontines.js'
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
  // Les droits servent à l'interface (ex. proposer ou non la tontine garantie)
  reponse.json({ utilisateur, droits: await droitsUtilisateur(requete.utilisateurId) })
})

// ----- Mot de passe oublié (RG-40 à RG-45) -----

// POST /api/auth/reinitialisation/responsable — le responsable génère un code pour un membre
routeAuth.post('/reinitialisation/responsable', authentifier, async (requete, reponse) => {
  const donnees = valider(schemaCodeResponsable, requete.body)
  reponse.status(201).json(await codeParResponsable(requete.utilisateurId, donnees))
})

// POST /api/auth/reinitialisation/email — recevoir un code par email
routeAuth.post('/reinitialisation/email', async (requete, reponse) => {
  const { telephone } = valider(schemaDemandeEmail, requete.body)
  reponse.json(await codeParEmail(telephone))
})

// POST /api/auth/reinitialisation/valider — saisir le code et le nouveau mot de passe
routeAuth.post('/reinitialisation/valider', async (requete, reponse) => {
  const donnees = valider(schemaValidationCode, requete.body)
  reponse.json(await validerCode(donnees))
})
