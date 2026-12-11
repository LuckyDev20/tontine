import { verifierJeton } from '../services/auth.js'
import { ErreurApi } from '../utils/erreurs.js'

// Middleware qui protège une route : il exige un jeton valide dans l'en-tête
//   Authorization: Bearer <jeton>
// Si tout va bien, il ajoute requete.utilisateurId pour la suite du traitement.
export function authentifier(requete, reponse, suivant) {
  const entete = requete.headers.authorization ?? ''
  const [type, jeton] = entete.split(' ')

  if (type !== 'Bearer' || !jeton) {
    throw new ErreurApi(401, 'Vous devez être connecté')
  }

  requete.utilisateurId = verifierJeton(jeton)
  suivant()
}
