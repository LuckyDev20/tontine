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
| GET | `/api/auth/moi` | **oui** | Renvoie l'utilisateur connecté et ses droits (`tontine_garantie`) |
| POST | `/api/auth/reinitialisation/responsable` | **oui** | Le responsable génère un code pour un membre : `tontineId`, `adhesionId` |
| POST | `/api/auth/reinitialisation/email` | non | Recevoir un code par email : `telephone`. Réponse toujours identique |
| POST | `/api/auth/reinitialisation/valider` | non | `telephone`, `code` (6 chiffres), `nouveauMotDePasse`. Renvoie un jeton |

> Après une réinitialisation : les anciennes connexions sont fermées, et pendant 24 h il est impossible de confirmer ou refuser un paiement, de céder son tour ou de quitter une tontine (RG-44, RG-45).
> En développement, sans `EMAIL_API_URL`, l'email est affiché dans le terminal du serveur.
| GET | `/api/tontines` | **oui** | Mes tontines (gérées ou dont je suis membre), avec le tour en cours, ma cotisation du mois, mon tour et le nombre de membres qui ont payé |
| POST | `/api/tontines` | **oui** | Créer une tontine : `nom`, `montantMensuel`, `nombreMembres`, `moisDebut` (AAAA-MM), `type` (`simple` ou `garantie`), `responsableParticipe`, `accepterEngagement` |
| GET | `/api/tontines/invitation/:code` | **oui** | Voir une tontine avant de la rejoindre |
| POST | `/api/tontines/rejoindre` | **oui** | Rejoindre : `code`, `accepterEngagement: true`. Le dernier membre déclenche le démarrage et le calendrier |
| GET | `/api/tontines/:id` | **oui** | Détail : informations, membres et calendrier des tours |
| GET | `/api/tontines/:id/suivi` | **oui** | Paiements du mois : tous les membres pour le responsable (avec téléphones et liste à relancer), sa propre ligne pour un membre ; `compte_du_mois` (combien ont payé, visible par tous) ; ce qui est déjà déclaré et en attente de confirmation (`en_attente`) |
| POST | `/api/paiements` | **oui** | Déclarer un paiement : `objet` (`cotisation`, `penalite`, `caution`, `dette`, `versement`), `objetId`, `moyen`, `reference` |
| GET | `/api/paiements/a-confirmer` | **oui** | Les paiements que je dois confirmer |
| POST | `/api/paiements/:id/confirmer` | **oui** | Confirmer la réception |
| POST | `/api/paiements/:id/rejeter` | **oui** | Refuser, avec un `motif` |
| POST | `/api/tontines/:id/echanges` | **oui** | Céder mon tour du mois prochain |
| GET | `/api/tontines/:id/echanges` | **oui** | Les échanges de tours de la tontine |
| POST | `/api/echanges/:id/volontaire` | **oui** | Me porter volontaire (le premier est retenu) |
| POST | `/api/echanges/:id/confirmer` | **oui** | Le responsable confirme : les tours sont échangés |
| POST | `/api/echanges/:id/annuler` | **oui** | Annuler un échange |
| POST | `/api/tontines/:id/quitter` | **oui** | Quitter la tontine (si on n'a pas encore reçu la cagnotte) |
| PUT | `/api/tontines/:id/suppleant` | **oui** | Le responsable désigne son suppléant : `adhesionId` |
| GET | `/api/notifications` | **oui** | Mes notifications (rappels, retards…) |
| POST | `/api/notifications/lues` | **oui** | Tout marquer comme lu |
| GET | `/api/notifications/compteurs` | **oui** | Les chiffres des pastilles : `notifications_non_lues`, `paiements_a_confirmer` |

## Tâches automatiques

Le serveur lance les tâches du cycle mensuel au démarrage, puis toutes les heures :
1. clôture du mois précédent ;
2. traitement des impayés : caution, garantie du responsable, dettes, suspension après deux impayés ;
3. report du tour d'un membre suspendu ;
4. ouverture du nouveau mois (cotisations) ;
5. pénalités de retard après le 10 ;
6. commission de 3 % des tontines garanties, prélevée sur la caution après 48 heures ;
7. annulation des échanges de tours expirés ;
8. fin du cycle : redistribution des pénalités aux membres ponctuels, restitution des cautions ;
9. rappels et alertes.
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
