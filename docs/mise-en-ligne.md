# Mise en ligne d'E-Tontine

Hébergement 100 % gratuit pour le pilote :

| Partie | Service | Rôle |
|---|---|---|
| Base de données | **Neon** (PostgreSQL) | Gratuit sans limite de durée, 1 Go |
| Backend (API) | **Render** (Web Service gratuit) | Node.js + Express |
| Frontend | **Vercel** | Site React (Vite), installable sur le téléphone (PWA) |
| Tâches du jour | **GitHub Actions** | Appelle `POST /api/taches` chaque jour |

```
Téléphone ──> Vercel (frontend) ──> Render (API) ──> Neon (PostgreSQL)
                                        ▲
              GitHub Actions ───────────┘  (tâches du jour, 2 fois par jour)
```

## Limites de l'offre gratuite

- Le serveur Render **s'endort après 15 minutes** sans visite ; le réveil prend environ une minute.
  L'appli affiche alors « Le serveur se réveille… ».
- Son planificateur interne ne tourne pas pendant qu'il dort : c'est pourquoi GitHub Actions
  lance les tâches du jour (ouvrir le mois, retards, pénalités, rappels).
- Pour supprimer la mise en veille : offre payante Render.

## Secrets : où va quoi

Aucun secret dans le code ni sur GitHub. Ils se collent **directement** dans chaque service.

| Variable | Où | Valeur |
|---|---|---|
| `DATABASE_URL` | Render | Adresse de connexion Neon (« Connection string ») |
| `JWT_SECRET` | Render | Nouvelle clé aléatoire (différente de celle du `.env` local) |
| `TACHES_CLE` | Render **et** GitHub (secret) | Autre clé aléatoire, identique aux deux endroits |
| `FRONTEND_URL` | Render | Adresse Vercel, ex. `https://e-tontine.vercel.app` |
| `JWT_DUREE` | Render | `90d` |
| `API_URL` | GitHub (secret) | Adresse Render, ex. `https://e-tontine-api.onrender.com` |
| `VITE_API_URL` | Vercel | Adresse Render (pas un secret : elle est visible dans le site) |

Générer une clé aléatoire :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Étapes

1. **Neon** : créer un projet (région Europe, la plus proche de l'Afrique de l'Ouest), copier la *connection string*.
2. **Render** : New > Web Service > dépôt `tontine`
   - Root Directory : `backend`
   - Build Command : `npm ci`
   - Start Command : `npm run migrer && npm start` (les migrations s'appliquent à chaque démarrage ; elles sont idempotentes)
   - Instance : Free, variables ci-dessus
   - Vérifier : `https://…onrender.com/api/sante`
3. **Vercel** : Add New > Project > dépôt `tontine`
   - Root Directory : `frontend`, Framework : Vite
   - Variable `VITE_API_URL`
   - `vercel.json` renvoie toutes les adresses vers `index.html` (liens `/rejoindre/CODE`)
4. **Render** : mettre la vraie adresse Vercel dans `FRONTEND_URL`, puis redéployer.
5. **GitHub** : Settings > Secrets and variables > Actions : `API_URL` et `TACHES_CLE`,
   puis onglet Actions > « Tâches du jour » > Run workflow pour tester.

## Après chaque `git push`

Render et Vercel redéploient automatiquement la branche `main`.
