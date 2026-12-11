import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { pool } from '../db/pool.js'
import { config } from '../config.js'
import { ErreurApi } from '../utils/erreurs.js'

// Coût du hachage : plus il est élevé, plus il est lent de tester des millions de mots de passe.
export const COUT_HACHAGE = 12

// Un hachage factice, utilisé quand le numéro n'existe pas : la réponse prend alors le même temps
// que pour un vrai compte, et on ne peut pas deviner quels numéros sont inscrits.
const HACHAGE_FACTICE = bcrypt.hashSync('mot-de-passe-factice', COUT_HACHAGE)

// Les informations d'un utilisateur qu'on peut renvoyer (jamais le hachage du mot de passe !)
const COLONNES_PUBLIQUES = 'id, telephone, nom, prenom, email, identite_verifiee, cree_le'

export function creerJeton(utilisateur) {
  // "sub" (subject) est le nom standard du champ qui identifie l'utilisateur dans un JWT
  return jwt.sign({ sub: String(utilisateur.id) }, config.jwtSecret, { expiresIn: config.jwtDuree })
}

export async function inscrire({ telephone, nom, prenom, email, motDePasse }) {
  const motDePasseHash = await bcrypt.hash(motDePasse, COUT_HACHAGE)

  try {
    const { rows } = await pool.query(
      `INSERT INTO utilisateur (telephone, nom, prenom, email, mot_de_passe_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${COLONNES_PUBLIQUES}`,
      [telephone, nom, prenom, email ?? null, motDePasseHash],
    )
    const utilisateur = rows[0]

    await pool.query(
      `INSERT INTO journal (utilisateur_id, action) VALUES ($1, 'inscription')`,
      [utilisateur.id],
    )

    return { utilisateur, jeton: creerJeton(utilisateur) }
  } catch (erreur) {
    // 23505 = violation d'une contrainte UNIQUE dans PostgreSQL
    if (erreur.code === '23505') {
      const champ = erreur.constraint?.includes('email') ? 'email' : 'telephone'
      const message = champ === 'email'
        ? 'Cette adresse email est déjà utilisée'
        : 'Ce numéro de téléphone a déjà un compte'
      throw new ErreurApi(409, message, [{ champ, message }])
    }
    throw erreur
  }
}

export async function connecter({ telephone, motDePasse }) {
  const { rows } = await pool.query(
    `SELECT ${COLONNES_PUBLIQUES}, mot_de_passe_hash FROM utilisateur WHERE telephone = $1`,
    [telephone],
  )
  const ligne = rows[0]

  // On compare toujours un mot de passe, même si le compte n'existe pas (voir HACHAGE_FACTICE)
  const correct = await bcrypt.compare(motDePasse, ligne?.mot_de_passe_hash ?? HACHAGE_FACTICE)

  if (!ligne || !correct) {
    // Même message dans les deux cas : on ne révèle pas si le numéro est inscrit
    throw new ErreurApi(401, 'Numéro de téléphone ou mot de passe incorrect')
  }

  const { mot_de_passe_hash: _hash, ...utilisateur } = ligne
  return { utilisateur, jeton: creerJeton(utilisateur) }
}

export async function trouverUtilisateur(id) {
  const { rows } = await pool.query(`SELECT ${COLONNES_PUBLIQUES} FROM utilisateur WHERE id = $1`, [id])
  return rows[0] ?? null
}

// Vérifie la signature et la date d'expiration du jeton.
// Renvoie l'identifiant de l'utilisateur et la date d'émission du jeton (en secondes).
export function verifierJeton(jeton) {
  try {
    const contenu = jwt.verify(jeton, config.jwtSecret)
    return { utilisateurId: Number(contenu.sub), emisLe: contenu.iat }
  } catch {
    throw new ErreurApi(401, 'Session expirée ou invalide, reconnectez-vous')
  }
}
