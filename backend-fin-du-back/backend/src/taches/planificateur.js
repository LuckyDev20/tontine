import { executerTachesDuJour } from '../services/cycle.js'
import { aujourdhuiIso } from '../utils/dates.js'

const UNE_HEURE = 60 * 60 * 1000

// Lance les tâches du cycle mensuel au démarrage du serveur, puis toutes les heures.
// Elles sont idempotentes : les relancer souvent ne crée pas de doublons, et si le serveur
// était arrêté pendant quelques jours, le retard est rattrapé au redémarrage.
export function demarrerPlanificateur() {
  const executer = async () => {
    try {
      const bilan = await executerTachesDuJour(aujourdhuiIso())
      const total = Object.values(bilan).reduce((somme, n) => somme + n, 0)
      if (total > 0) console.log(`[tâches ${aujourdhuiIso()}]`, bilan)
    } catch (erreur) {
      console.error('[tâches] échec :', erreur.message)
    }
  }
  executer()
  return setInterval(executer, UNE_HEURE)
}
