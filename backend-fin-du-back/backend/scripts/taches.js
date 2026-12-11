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
  const libelles = {
    toursClotures: 'mois clôturés',
    impayesTraites: 'impayés traités',
    toursReportes: 'tours reportés (membre suspendu)',
    toursOuverts: 'mois ouverts',
    penalitesCreees: 'pénalités de retard',
    commissionsCreees: 'commissions à reverser',
    commissionsPrelevees: 'commissions prélevées sur caution',
    echangesAnnules: 'échanges expirés',
    cyclesTermines: 'cycles terminés',
    notificationsEnvoyees: 'rappels et alertes',
  }
  console.log(`Tâches du ${date} :`)
  for (const [cle, nombre] of Object.entries(bilan)) {
    console.log(`  ${(libelles[cle] ?? cle).padEnd(36, ' ')}: ${nombre}`)
  }
} finally {
  await pool.end()
}
