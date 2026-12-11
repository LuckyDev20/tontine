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
  jwtDuree: lire('JWT_DUREE', '90d'), // connexion longue sur le téléphone (RG-40)
  // Adresse(s) de l'interface, séparées par des virgules.
  // La première sert à construire les liens d'invitation ; toutes ont le droit d'appeler l'API (CORS).
  originesAutorisees: lire('FRONTEND_URL', 'http://localhost:5173').split(',').map((adresse) => adresse.trim()),
  // Envoi des emails : tant qu'aucun service n'est configuré, ils sont affichés dans le terminal
  emailApiUrl: process.env.EMAIL_API_URL ?? '',
  emailApiCle: process.env.EMAIL_API_CLE ?? '',
  emailExpediteur: process.env.EMAIL_EXPEDITEUR ?? 'E-Tontine <no-reply@e-tontine.local>',
  // Clé secrète pour lancer les tâches du jour depuis l'extérieur (GitHub Actions).
  // Vide : la route POST /api/taches est désactivée.
  tachesCle: process.env.TACHES_CLE ?? '',
}

config.frontendUrl = config.originesAutorisees[0]

if (config.tachesCle && config.tachesCle.length < 32) {
  throw new Error('TACHES_CLE doit faire au moins 32 caractères (même méthode que JWT_SECRET).')
}
