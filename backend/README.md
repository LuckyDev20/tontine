# Backend E-Tontine

API Node.js + Express, base de données PostgreSQL.

## Installation

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Créer le fichier `.env` à partir du modèle :
   ```bash
   copy .env.example .env
   ```
   Puis ouvrir `.env` et remplacer `MOT_DE_PASSE_ICI` par le mot de passe de l'utilisateur PostgreSQL `tontine_app`.

   ⚠️ Si le mot de passe contient des caractères spéciaux, il faut les **encoder** dans l'adresse :
   `@` → `%40`, `:` → `%3A`, `/` → `%2F`, `#` → `%23`, `?` → `%3F`, `&` → `%26`, `%` → `%25`.

3. Créer les tables :
   ```bash
   npm run migrer
   ```
4. Démarrer l'API (redémarre toute seule à chaque modification) :
   ```bash
   npm run dev
   ```
5. Vérifier : ouvrir http://localhost:3000/api/sante

## Organisation

```
src/
├── server.js            Démarre le serveur
├── app.js               Application Express : middlewares et routes
├── config.js            Lit et vérifie la configuration (.env)
├── routes/              Les routes de l'API
└── db/
    ├── pool.js          Connexion à PostgreSQL
    ├── migrer.js        Applique les migrations
    └── migrations/      Fichiers SQL, appliqués dans l'ordre
```

## Règle d'or

Une migration déjà appliquée **ne se modifie jamais**. Pour changer la base, on crée une nouvelle migration
(`002_...sql`, `003_...sql`…).
