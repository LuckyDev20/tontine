import { pool } from '../db/pool.js'
import { verifierJeton } from '../services/auth.js'
import { ErreurApi } from '../utils/erreurs.js'

// Middleware qui protège une route : il exige un jeton valide dans l'en-tête
//   Authorization: Bearer <jeton>
// Si tout va bien, il ajoute requete.utilisateurId pour la suite du traitement.
export async function authentifier(requete, reponse, suivant) {
  const entete = requete.headers.authorization ?? ''
  const [type, jeton] = entete.split(' ')

  if (type !== 'Bearer' || !jeton) {
    throw new ErreurApi(401, 'Vous devez être connecté')
  }

  const { utilisateurId, emisLe } = verifierJeton(jeton)

  // RG-44 : un jeton émis AVANT le dernier changement de mot de passe n'est plus valable.
  // C'est ce qui déconnecte toutes les anciennes sessions après une réinitialisation.
  const { rows } = await pool.query(
    `SELECT floor(extract(epoch FROM mot_de_passe_modifie_le))::bigint AS modifie_le FROM utilisateur WHERE id = $1`,
    [utilisateurId],
  )
  if (!rows[0]) throw new ErreurApi(401, 'Compte introuvable, reconnectez-vous')
  if (rows[0].modifie_le !== null && emisLe < rows[0].modifie_le) {
    throw new ErreurApi(401, 'Votre mot de passe a été changé : reconnectez-vous')
  }

  requete.utilisateurId = utilisateurId
  suivant()
}
