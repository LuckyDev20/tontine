import { app } from './app.js'
import { config } from './config.js'
import { demarrerPlanificateur } from './taches/planificateur.js'

app.listen(config.port, () => {
  console.log(`API E-Tontine démarrée : http://localhost:${config.port}/api/sante`)
  demarrerPlanificateur()
})
