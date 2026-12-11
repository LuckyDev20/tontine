# Parcours utilisateurs et écrans — E-Tontine

> Version 1.1 — Décembre 2026
> Références : [Cahier des charges](cahier-des-charges.md) · [Modèle de données](modele-de-donnees.md) · [API](../backend/README.md)

---

## 1. Principes de l'interface

- **Mobile d'abord** : la plupart des utilisateurs utiliseront un téléphone Android, parfois d'entrée de gamme, avec une connexion 3G.
- **Installable** (PWA) : l'application s'ajoute à l'écran d'accueil comme une vraie application, sans passer par le Play Store.
- **Simple et en français clair** : des mots du quotidien (« payer », « reçu », « en retard »), pas de jargon. Les montants toujours écrits en entier : **10 000 F**.
- **Une action principale par écran**, avec un gros bouton facile à toucher.
- **L'argent est toujours visible** : chaque écran qui parle d'argent affiche le montant, à qui, et avant quelle date.
- **Rassurer** : chaque action importante (payer, confirmer, quitter) demande une confirmation et affiche un message clair ensuite.

## 2. Les profils

| Profil | Ce qu'il vient faire |
|---|---|
| **Membre** | Savoir combien payer, à qui et avant quand ; déclarer son paiement ; savoir quand il reçoit ; confirmer les paiements reçus quand c'est son tour |
| **Responsable** | Créer la tontine et inviter ; suivre qui a payé ; relancer les retardataires ; confirmer les paiements ; faire ses versements |
| **Visiteur** | Comprendre l'application ; créer un compte ; rejoindre une tontine avec un code reçu |

Une même personne peut être membre d'une tontine et responsable d'une autre : l'interface s'adapte **tontine par tontine**.

## 3. Parcours principaux

### P1 — Rejoindre une tontine (visiteur → membre)
1. Awa reçoit sur WhatsApp un lien d'invitation (ou un code à 8 caractères).
2. Elle crée son compte : prénom, nom, numéro de téléphone, mot de passe.
3. Elle voit l'**aperçu** : nom de la tontine, responsable, montant mensuel, nombre de places restantes, type (simple ou garantie, avec la commission).
4. Elle lit l'**engagement** (les règles : date limite du 10, pénalité de 5 %, caution…) et le coche.
5. Elle rejoint : écran de succès, avec la **caution à verser** et sa **place** dans l'ordre.

### P2 — Payer sa cotisation (membre)
1. Notification : « Rappel : votre cotisation de 10 000 F est à payer dans 5 jours. »
2. Sur l'accueil de la tontine, une carte **« À payer ce mois »** : 10 000 F à **Issa**, avant le **10/02**, avec son numéro Orange Money.
3. Awa paie avec son téléphone (hors de l'application), reçoit un SMS avec la référence.
4. Elle appuie sur **« J'ai payé »**, choisit le moyen (Orange Money), saisit la référence, valide.
5. La carte passe à **« En attente de confirmation par Issa »**, puis à **« Payé ✓ »** quand Issa confirme.

### P3 — Confirmer un paiement reçu (membre bénéficiaire, ou responsable)
1. Notification ou badge : « 3 paiements à confirmer ».
2. Liste : qui, combien, référence, date.
3. Pour chaque paiement : **« Reçu »** ou **« Pas reçu »** (avec un motif). Le payeur est prévenu.

### P4 — Créer et lancer une tontine (responsable)
1. **« Créer une tontine »** : nom, montant mensuel, nombre de membres, mois de début, type (simple ou garantie : la garantie n'est proposée que si le responsable y a droit), participer ou non.
2. Écran de succès avec le **code d'invitation** et un bouton **« Partager sur WhatsApp »**.
3. Écran **« En attente »** : la liste des inscrits se remplit (3 / 10). Quand la tontine est complète, elle démarre et le calendrier apparaît.

### P5 — Suivre le mois et relancer (responsable)
1. Tableau de bord du mois : **7 payés · 2 en attente · 1 à relancer**, et le bénéficiaire du mois.
2. Liste des membres avec leur situation (payé, en attente, à payer, en retard, impayé).
3. Pour un retardataire : bouton **« Appeler »** (ouvre le téléphone) et **« Écrire sur WhatsApp »** (RG-24b).
4. Section **« Mes versements à faire »** (cautions, garanties, redistribution) avec la date limite.

### P6 — Céder son tour (membre) — RG-10 à RG-15
1. Dans le calendrier, sur son tour du mois prochain : **« Céder mon tour »**, avec une explication (échange, pas d'abandon).
2. Les autres membres reçoivent une notification et un bouton **« Je suis volontaire »**.
3. Le responsable voit **« Échange à confirmer »** et confirme. Tout le monde voit le nouveau calendrier.

### P7 — Quitter une tontine (membre) — RG-38, RG-39
1. Dans les paramètres de la tontine : **« Quitter la tontine »**.
2. Si c'est possible : récapitulatif de ce qu'il va récupérer (remboursements + caution) et confirmation.
3. Sinon : message clair expliquant pourquoi (cagnotte déjà reçue, ou dettes à régler d'abord).

### P8 — Mot de passe oublié (RG-40 à RG-45)
1. Sur l'écran de connexion, Ali appuie sur **« Mot de passe oublié ? »**.
2. Deux choix : **recevoir un code par email** (s'il a donné son email), ou **demander un code à son responsable**.
3. Ali appelle son responsable. Dans le suivi du mois, celui-ci appuie sur **« Réinitialiser l'accès »** à côté du nom d'Ali : un code à 6 chiffres s'affiche, valable 15 minutes. Il le lui dicte, ou l'envoie par WhatsApp.
4. Ali saisit son numéro, le code et son nouveau mot de passe : il est connecté. Pendant 24 heures, il ne peut pas confirmer de paiement, céder son tour ni quitter la tontine.

## 4. Liste des écrans

| # | Écran | Profil | API utilisée |
|---|---|---|---|
| E1 | Accueil public (présentation) | visiteur | — |
| E2 | Inscription | visiteur | `POST /auth/inscription` |
| E3 | Connexion | visiteur | `POST /auth/connexion` |
| E4 | **Mes tontines** (accueil connecté) : cartes des tontines + « Créer » + « Rejoindre » | tous | `GET /tontines` |
| E5 | Rejoindre : saisie du code → aperçu → engagement | membre | `GET /tontines/invitation/:code`, `POST /tontines/rejoindre` |
| E6 | Créer une tontine (formulaire en étapes) | responsable | `POST /tontines` |
| E7 | Tontine — **Ce mois** : ce que je dois, le bénéficiaire, mes dettes | membre | `GET /tontines/:id/suivi` |
| E8 | Tontine — **Calendrier** des tours + céder mon tour | tous | `GET /tontines/:id`, `POST /tontines/:id/echanges` |
| E9 | Tontine — **Membres** | tous | `GET /tontines/:id` |
| E10 | Tontine — **Tableau de bord** du responsable | responsable | `GET /tontines/:id/suivi` |
| E11 | **Déclarer un paiement** (moyen + référence) | tous | `POST /paiements` |
| E12 | **Paiements à confirmer** | bénéficiaire, responsable | `GET /paiements/a-confirmer`, `POST /paiements/:id/confirmer`, `/rejeter` |
| E13 | Échanges de tours (volontaire, confirmer, annuler) | tous | `GET /tontines/:id/echanges`, `POST /echanges/:id/...` |
| E14 | **Notifications** | tous | `GET /notifications`, `POST /notifications/lues` |
| E15 | Paramètres de la tontine : code d'invitation, suppléant, quitter | tous | `PUT /tontines/:id/suppleant`, `POST /tontines/:id/quitter` |
| E16 | Mon profil, déconnexion | tous | `GET /auth/moi` |
| E17 | Mot de passe oublié : choix email ou responsable | visiteur | `POST /auth/reinitialisation/email` |
| E18 | Saisir le code et le nouveau mot de passe | visiteur | `POST /auth/reinitialisation/valider` |
| E19 | Code de réinitialisation généré pour un membre | responsable | `POST /auth/reinitialisation/responsable` |

## 5. Navigation

Barre de navigation en bas de l'écran (habitude des applications mobiles), 3 onglets :

```
[ 🏠 Mes tontines ]   [ ✅ À confirmer (3) ]   [ 🔔 Notifications (2) ]
```

À l'intérieur d'une tontine, des onglets en haut : **Ce mois · Calendrier · Membres** (et **Tableau de bord** pour le responsable).

## 6. Compléments à apporter au backend

Écrire les parcours a révélé quelques manques dans l'API :

- [x] **Le numéro de paiement du destinataire** : pour payer par Orange Money, le membre doit connaître le numéro du bénéficiaire du mois (ou du responsable). Aujourd'hui, seuls le responsable et le suppléant voient les numéros (RG-24b). Il faut exposer **uniquement** le numéro de la personne à payer, dans « Ce mois ».
- [x] **Les paiements de l'utilisateur** dans « Ce mois » : l'identifiant de la cotisation, de la caution, des pénalités et des dettes à régler, avec le destinataire de chacun.
- [x] **Savoir si l'utilisateur peut créer une tontine garantie**, pour n'afficher cette option qu'à ceux qui y ont droit.
- [x] **Lien d'invitation** : une adresse du type `…/rejoindre/K7MX4QRA`, à partager sur WhatsApp.
