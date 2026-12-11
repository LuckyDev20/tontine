import { Router } from 'express'
import { authentifier } from '../middlewares/authentifier.js'
import { mesNotifications, marquerToutesLues, compteurs } from '../services/notifications.js'

export const routeNotifications = Router()
routeNotifications.use(authentifier)

// GET /api/notifications — mes 50 dernières notifications
routeNotifications.get('/', async (requete, reponse) => {
  reponse.json({ notifications: await mesNotifications(requete.utilisateurId) })
})

// POST /api/notifications/lues — tout marquer comme lu
routeNotifications.post('/lues', async (requete, reponse) => {
  reponse.json({ marquees: await marquerToutesLues(requete.utilisateurId) })
})

// GET /api/notifications/compteurs — les pastilles de la barre de navigation
routeNotifications.get('/compteurs', async (requete, reponse) => {
  reponse.json(await compteurs(requete.utilisateurId))
})
