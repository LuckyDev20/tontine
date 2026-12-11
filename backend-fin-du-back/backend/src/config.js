// Lit la configuration dans les variables d'environnement (fichier .env).
// On vérifie dès le démarrage qu'il ne manque rien : mieux vaut une erreur claire tout de suite
// qu'un bug mystérieux plus tard.

function lire(nom, valeurParDefaut) {
  const valeur = process.env[nom] ?? valeurParDefaut
  if (valeur === undefined || valeur === '') {
    throw new Error(`Variable d'environnement manquante : ${nom}. Vérifie ton fichier .env (modèle : .env.example).`)
  }
  return valeur
}

const jwtSecret = lire('JWT_SECRET')
if (jwtSecret.length < 32 || jwtSecret.startsWith('REMPLACE')) {
  throw new Error('JWT_SECRET doit être une clé aléatoire d\'au moins 32 caractères (voir .env.example).')
}

export const config = {
  port: Number(lire('PORT', '3000')),
  databaseUrl: lire('DATABASE_URL'),
  jwtSecret,
  jwtDuree: lire('JWT_DUREE', '7d'),
}
