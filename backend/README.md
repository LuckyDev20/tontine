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
   Puis ouvrir `.env` et remplacer :
   - `MOT_DE_PASSE_ICI` par le mot de passe de l'utilisateur PostgreSQL `tontine_app` ;
   - `REMPLACE_PAR_UNE_LONGUE_CLE_ALEATOIRE` par une clé générée avec :
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```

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

## Tests

```bash
npm test
```

## Routes de l'API

| Méthode | Route | Protégée | Rôle |
|---|---|---|---|
| GET | `/api/sante` | non | Vérifie que l'API et la base fonctionnent |
| POST | `/api/auth/inscription` | non | Crée un compte : `telephone`, `nom`, `prenom`, `motDePasse`, `email` (facultatif) |
| POST | `/api/auth/connexion` | non | Se connecter : `telephone`, `motDePasse`. Renvoie un jeton |
| GET | `/api/auth/moi` | **oui** | Renvoie l'utilisateur connecté |
| GET | `/api/tontines` | **oui** | Mes tontines (gérées ou dont je suis membre) |
| POST | `/api/tontines` | **oui** | Créer une tontine : `nom`, `montantMensuel`, `nombreMembres`, `moisDebut` (AAAA-MM), `type` (`simple` ou `garantie`), `responsableParticipe`, `accepterEngagement` |
| GET | `/api/tontines/invitation/:code` | **oui** | Voir une tontine avant de la rejoindre |
| POST | `/api/tontines/rejoindre` | **oui** | Rejoindre : `code`, `accepterEngagement: true`. Le dernier membre déclenche le démarrage et le calendrier |
| GET | `/api/tontines/:id` | **oui** | Détail : informations, membres et calendrier des tours |
| GET | `/api/tontines/:id/suivi` | **oui** | Paiements du mois : tous les membres pour le responsable (avec téléphones et liste à relancer), sa propre ligne pour un membre |
| POST | `/api/paiements` | **oui** | Déclarer un paiement : `objet` (`cotisation`, `penalite`, `caution`), `objetId`, `moyen`, `reference` |
| GET | `/api/paiements/a-confirmer` | **oui** | Les paiements que je dois confirmer |
| POST | `/api/paiements/:id/confirmer` | **oui** | Confirmer la réception |
| POST | `/api/paiements/:id/rejeter` | **oui** | Refuser, avec un `motif` |
| GET | `/api/notifications` | **oui** | Mes notifications (rappels, retards…) |
| POST | `/api/notifications/lues` | **oui** | Tout marquer comme lu |

## Tâches automatiques

Le serveur lance les tâches du cycle mensuel au démarrage, puis toutes les heures :
ouverture du mois (cotisations), pénalités de retard après le 10, clôture du mois, rappels.
Elles sont **idempotentes** : les relancer ne crée aucun doublon.

Pour les lancer à la main, ou **simuler une date** :
```bash
npm run taches                 # aujourd'hui
npm run taches -- 2027-01-11   # comme si on était le 11 janvier 2027
```

Une route protégée exige l'en-tête `Authorization: Bearer <jeton>`.

## Organisation

```
src/
├── server.js            Démarre le serveur
├── app.js               Application Express : middlewares et routes
├── config.js            Lit et vérifie la configuration (.env)
├── routes/              Les routes de l'API (reçoivent la requête, renvoient la réponse)
├── services/            La logique métier et l'accès à la base
├── middlewares/         Traitements communs (ex. vérifier qu'on est connecté)
├── utils/               Outils : erreurs, validation, téléphone (+ leurs tests)
└── db/
    ├── pool.js          Connexion à PostgreSQL
    ├── migrer.js        Applique les migrations
    └── migrations/      Fichiers SQL, appliqués dans l'ordre
```

## Règle d'or

Une migration déjà appliquée **ne se modifie jamais**. Pour changer la base, on crée une nouvelle migration
(`002_...sql`, `003_...sql`…).
