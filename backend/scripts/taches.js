// Lance les tâches du cycle mensuel à une date donnée, pour tester ou pour rattraper un retard.
//
// Utilisation :
//   npm run taches                 → aujourd'hui
//   npm run taches -- 2027-01-11   → comme si on était le 11 janvier 2027
//
// En temps normal, c'est le serveur qui les lance tout seul, toutes les heures.

import { executerTachesDuJour } from '../src/services/cycle.js'
import { aujourdhuiIso } from '../src/utils/dates.js'
import { pool } from '../src/db/pool.js'

const date = process.argv[2] ?? aujourdhuiIso()
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  console.error('Date invalide. Format attendu : AAAA-MM-JJ (exemple : 2027-01-11)')
  process.exit(1)
}

try {
  const bilan = await executerTachesDuJour(date)
  console.log(`Tâches du ${date} :`)
  console.log(`  tours ouverts          : ${bilan.toursOuverts}`)
  console.log(`  pénalités créées       : ${bilan.penalitesCreees}`)
  console.log(`  tours clôturés         : ${bilan.toursClotures}`)
  console.log(`  notifications envoyées : ${bilan.notificationsEnvoyees}`)
} finally {
  await pool.end()
}
