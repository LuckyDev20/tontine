import { reinitialisationRecente } from '../services/reinitialisation.js'
import { ErreurApi } from '../utils/erreurs.js'

// RG-45 : pendant 24 heures après une réinitialisation du mot de passe, les actions sensibles
// sont bloquées (confirmer ou refuser un paiement, céder son tour, quitter une tontine).
// À placer APRÈS authentifier.
export async function actionSensible(requete, reponse, suivant) {
  if (await reinitialisationRecente(requete.utilisateurId)) {
    throw new ErreurApi(403, 'Par sécurité, cette action est bloquée pendant 24 heures après un changement de mot de passe.')
  }
  suivant()
}
