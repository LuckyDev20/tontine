# E-Tontine — frontend

Application web (mobile d'abord) d'E-Tontine, faite avec **React 19** et **Vite**.
Les écrans suivent les [maquettes Figma](https://www.figma.com/design/nEL6e5CMSVbXokjFSjkRzj).

## Lancer en développement

Le backend doit tourner en même temps (`npm run dev` dans `backend`, port 3000).

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:5173. Les appels à `/api` sont transmis au backend par Vite (voir `vite.config.js`).

## Organisation

| Dossier | Rôle |
|---|---|
| `src/api/` | `client.js` : toutes les requêtes au backend (jeton, erreurs) |
| `src/auth/` | Qui est connecté : `FournisseurAuth` et le hook `useAuth()` |
| `src/components/` | Morceaux réutilisables : champs, boutons, logo, icônes, routes protégées |
| `src/pages/` | Un fichier par écran (E1 Bienvenue, E2 Inscription, E3 Connexion…) |
| `src/utils/` | Fonctions sans React : formats de téléphone, de code, de montant |

## Écrans faits

- E1 Bienvenue, E2 Inscription, E3 Connexion
- E17 Mot de passe oublié, demande de code par email, E18 Nouveau mot de passe
- E4 Mes tontines (cartes avec statut du mois, progression pour le responsable)
- Barre de navigation avec pastilles : Mes tontines, À confirmer, Notifications
- Créer une tontine, puis partager le lien d'invitation (WhatsApp ou copie)
- Rejoindre : coller le lien ou le code, puis E5 (aperçu, engagement, confirmation)
- À confirmer : « J'ai reçu » ou « Pas reçu » (avec motif)
- Notifications
- E7 Une tontine : onglets Ce mois (à payer, mon tour, caution, dettes, suivi du responsable), Calendrier, Membres
- « J'ai payé » : déclarer un paiement Orange Money / Moov Money / espèces avec la référence du SMS
- E19 Code pour un membre qui a oublié son mot de passe (responsable)
