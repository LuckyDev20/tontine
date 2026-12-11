import express from 'express'
import cors from 'cors'
import { routeSante } from './routes/sante.js'

// L'application Express : on y branche les "middlewares" (traitements communs à toutes les requêtes)
// et les routes. Elle est séparée de server.js pour pouvoir la tester sans démarrer de serveur.
export const app = express()

app.use(cors()) // autorise le frontend (sur une autre adresse) à appeler l'API
app.use(express.json()) // lit le corps des requêtes envoyées en JSON

app.use('/api/sante', routeSante)

// Aucune route ne correspond : erreur 404
app.use((requete, reponse) => {
  reponse.status(404).json({ erreur: 'Route introuvable' })
})

// Gestion centralisée des erreurs : on journalise le détail, et on renvoie un message neutre
// (on ne montre jamais les détails techniques à l'utilisateur).
app.use((erreur, requete, reponse, suivant) => {
  console.error(erreur)
  reponse.status(500).json({ erreur: 'Erreur interne du serveur' })
})
