import { ErreurApi } from './erreurs.js'

// Vérifie des données avec un schéma zod.
// Si elles sont valides : renvoie les données nettoyées.
// Sinon : lance une erreur 400 qui liste les champs incorrects.
export function valider(schema, donnees) {
  const resultat = schema.safeParse(donnees)
  if (!resultat.success) {
    const details = resultat.error.issues.map((probleme) => ({
      champ: probleme.path.join('.'),
      message: probleme.message,
    }))
    throw new ErreurApi(400, 'Données invalides', details)
  }
  return resultat.data
}
