import express from 'express'
import cors from 'cors'
import { routeSante } from './routes/sante.js'
import { routeAuth } from './routes/auth.js'
import { routeTontines } from './routes/tontines.js'
import { routePaiements } from './routes/paiements.js'
import { routeNotifications } from './routes/notifications.js'
import { routeEchanges } from './routes/echanges.js'
import { routeTaches } from './routes/taches.js'
import { config } from './config.js'
import { ErreurApi } from './utils/erreurs.js'

// L'application Express : on y branche les "middlewares" (traitements communs à toutes les requêtes)
// et les routes. Elle est séparée de server.js pour pouvoir la tester sans démarrer de serveur.
export const app = express()

// CORS : seul le site E-Tontine (FRONTEND_URL) a le droit d'appeler l'API depuis un navigateur.
// En ligne, le frontend (Vercel) et l'API (Render) ont des adresses différentes.
app.use(cors({ origin: config.originesAutorisees }))
app.use(express.json({ limit: '100kb' })) // lit le corps JSON, avec une taille maximale

app.use('/api/sante', routeSante)
app.use('/api/auth', routeAuth)
app.use('/api/tontines', routeTontines)
app.use('/api/paiements', routePaiements)
app.use('/api/notifications', routeNotifications)
app.use('/api/echanges', routeEchanges)
app.use('/api/taches', routeTaches)

// Aucune route ne correspond : erreur 404
app.use((requete, reponse) => {
  reponse.status(404).json({ erreur: 'Route introuvable' })
})

// Gestion centralisée des erreurs.
// Express 5 transmet ici automatiquement les erreurs des routes, même asynchrones.
app.use((erreur, requete, reponse, suivant) => {
  // Erreur prévue (données invalides, non connecté…) : on renvoie son message
  if (erreur instanceof ErreurApi) {
    return reponse.status(erreur.statut).json({ erreur: erreur.message, details: erreur.details })
  }
  // Corps de requête qui n'est pas du JSON valide
  if (erreur.type === 'entity.parse.failed') {
    return reponse.status(400).json({ erreur: 'Le corps de la requête doit être du JSON valide' })
  }
  // Erreur imprévue : on garde le détail pour nous, et on renvoie un message neutre
  console.error(erreur)
  reponse.status(500).json({ erreur: 'Erreur interne du serveur' })
})
