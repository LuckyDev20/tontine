# Cahier des charges — E-Tontine (nom provisoire)

> Version 1.6 — Décembre 2026
> Porteur du projet : Loukman Ouedraogo
> Statut : **projet réel**, destiné à être utilisé par de vraies tontines

---

## 1. Contexte

La tontine est une pratique d'épargne collective très répandue au Burkina Faso et en Afrique de l'Ouest :
un groupe de personnes cotise chaque mois, et la cagnotte est remise à un membre différent à chaque tour.

Aujourd'hui, la gestion se fait souvent sur un cahier ou dans un groupe WhatsApp, ce qui entraîne :
- des **oublis** et des **retards** de paiement ;
- des **désaccords** sur qui a payé, combien et quand ;
- un ordre des bénéficiaires mal connu ou contesté, et des échanges de tours difficiles à organiser ;
- l'absence de **sanction** claire pour les retardataires, et donc d'incitation à payer à temps.

## 2. Objectifs

L'application doit :
1. **Tenir les comptes** de façon fiable et transparente : chaque membre voit ce qu'il a payé et ce qu'il doit.
2. **Rappeler** automatiquement les échéances aux membres.
3. **Appliquer automatiquement** les pénalités de retard.
4. **Attribuer la cagnotte dans un ordre clair** (ordre d'inscription), tout en permettant la **solidarité** : un membre peut céder son tour à un volontaire qui en a besoin.
5. **Récompenser les membres ponctuels** en leur redistribuant les pénalités.
6. **Protéger les membres contre les impayés**, grâce à un responsable qui garantit la tontine en échange d'une commission.

Ce qui fait l'originalité du projet : une tontine **solidaire** (un membre peut céder son tour à quelqu'un dans le besoin)
et **équitable** (les retardataires paient, les membres ponctuels sont récompensés).

## 3. Acteurs et rôles

| Rôle | Description | Droits principaux |
|---|---|---|
| **Responsable** | Lance la tontine et veille à son bon déroulement. Il **n'est pas obligé d'y participer** | Créer la tontine, inviter les membres, suivre en temps réel **qui a payé et qui n'a pas encore payé**, accéder au numéro de téléphone des membres pour les **relancer par appel**, confirmer les paiements et les échanges de tours |
| **Membre** | Participe à une tontine | Voir ses paiements, retards, pénalités et son mois de tour, payer ou déclarer un paiement, céder son tour ou se porter volontaire, recevoir les rappels |
| **Visiteur** | Personne non connectée | Voir la page de présentation, créer un compte, rejoindre une tontine avec une invitation |

Le responsable peut **aussi être membre** de sa tontine s'il le souhaite : il cotise et reçoit alors comme les autres.
Une même personne peut être responsable d'une tontine et membre d'autres tontines.
Une personne peut participer à **plusieurs tontines** à la fois.

## 4. Règles de gestion

Ces règles sont le cœur de l'application. Chacune porte un numéro (RG) pour pouvoir y faire référence
dans le code et dans les tests.

### 4.1 Création d'une tontine
- **RG-01** — Le responsable définit : le nom, le **montant mensuel** de la cotisation, le **nombre de membres**, et le mois de début.
- **RG-02** — Le nombre de membres est libre (choisi par le responsable). Il fixe la durée du cycle : **N membres = N mois**.
- **RG-03** — La tontine ne démarre que lorsque tous les membres ont rejoint (invitation par lien ou code).
- **RG-04** — Le responsable **n'est pas obligé** de participer à sa tontine. À la création, il indique s'il en est aussi membre. S'il l'est, il est soumis aux mêmes règles que les autres (cotisation, tour, pénalités).

### 4.2 Cotisations
- **RG-05** — Chaque mois, **chaque membre** paie la cotisation, y compris le bénéficiaire du mois.
- **RG-06** — La **date limite de paiement** est le **10 de chaque mois**, à 23 h 59 (heure de Ouagadougou, GMT).
- **RG-07** — La cagnotte du mois est égale à **montant mensuel × nombre de membres**. Elle est remise au bénéficiaire du mois, déduction faite de la commission du responsable dans une tontine garantie (voir 4.7).

### 4.3 Attribution de la cagnotte : ordre d'inscription et cession de tour
- **RG-08** — Chaque membre reçoit la cagnotte **exactement une fois par cycle**.
- **RG-09** — L'ordre de passage suit l'**ordre d'inscription** dans la tontine : le premier membre inscrit reçoit la cagnotte le premier mois, le deuxième le deuxième mois, etc. Le calendrier complet est visible par tous dès le démarrage.
- **RG-10** — Un membre peut **céder son tour** du mois suivant. Il doit le faire **avant la fin du mois en cours**.
- **RG-11** — Quand un tour est cédé, les membres qui n'ont pas encore reçu peuvent se porter **volontaires** pour le prendre.
- **RG-12** — La cession est un **échange de tours** : le volontaire prend le mois cédé, et le membre qui a cédé prend le mois initialement prévu pour le volontaire. Ainsi, chacun reçoit toujours une fois (RG-08).
- **RG-13** — S'il y a plusieurs volontaires, le **premier qui s'est porté volontaire** est retenu. Le responsable **confirme** l'échange.
- **RG-14** — Si personne ne se porte volontaire avant la fin du mois, la cession est **annulée** : le membre garde son tour.
- **RG-15** — Chaque échange est **enregistré et visible** par tous les membres (qui a cédé, à qui, quand), et le calendrier est mis à jour.

### 4.4 Retards et pénalités
- **RG-16** — Un paiement **déclaré après le 10** est considéré **en retard**. C'est la date de **déclaration** qui compte (prouvée par la référence de la transaction), et non celle de la confirmation : un membre qui paie le 9 n'est pas pénalisé si le bénéficiaire confirme le 12. Si sa déclaration est refusée, il est en retard.
- **RG-17** — Chaque retard entraîne une **pénalité de 5 % du montant mensuel**, ajoutée à la **cotisation suivante**.
- **RG-18** — Les pénalités se **cumulent** : trois mois de retard = trois pénalités.
- **RG-19** — Si le retard a lieu le dernier mois du cycle, la pénalité est due immédiatement.
- **RG-20** — Les pénalités alimentent une **caisse des pénalités**, distincte de la cagnotte mensuelle.

### 4.5 Redistribution des pénalités
- **RG-21** — À la fin du cycle, la caisse des pénalités est **partagée à parts égales** entre les membres qui n'ont **jamais été en retard** pendant tout le cycle.
- **RG-22** — Si **tous** les membres ont eu au moins un retard, la caisse est partagée à parts égales entre **tous** les membres.

### 4.6 Rappels
- **RG-23** — Rappels automatiques de paiement : **5 jours avant**, **la veille** et **le jour** de la date limite.
- **RG-24** — Un membre en retard reçoit une alerte indiquant le montant de sa pénalité.
- **RG-24b** — Dès le 11 du mois, le responsable dispose de la **liste des membres en retard**, avec leur numéro de téléphone et un bouton d'**appel direct**, pour les relancer quand les notifications n'ont pas suffi.
- **RG-25** — Les membres sont prévenus de leur tour à venir, des cessions de tour (pour pouvoir se porter volontaires), des échanges confirmés et de la remise de la cagnotte.

### 4.7 Tontine garantie et commission du responsable
- **RG-26** — À la création, le responsable choisit le type de tontine :
  - **Tontine garantie** : il perçoit une commission et **garantit** les paiements ;
  - **Tontine simple** : ni commission, ni garantie.
- **RG-27** — Dans une tontine garantie, la commission est de **3 % de la cagnotte**, déduits de la cagnotte du bénéficiaire.
  Exemple : 10 membres × 10 000 F = 100 000 F → le bénéficiaire reçoit **97 000 F**, le responsable **3 000 F**.
- **RG-28** — Le type de tontine et la commission sont **affichés** avant l'inscription ; en rejoignant, le membre les **accepte**.
- **RG-29** — En cas d'impayé, le responsable **complète la cagnotte** du bénéficiaire dans un délai de **3 jours** après la date limite. Il utilise d'abord la **caution** du membre défaillant (RG-32).
- **RG-30** — L'application enregistre alors une **dette** du membre défaillant envers le responsable, avec tout l'historique de ses paiements. Le responsable peut s'en servir pour **poursuivre** la personne en dehors de l'application.
- **RG-31** — Avant de créer une tontine garantie, l'application **avertit** le responsable : la commission d'un cycle est généralement **inférieure** à la perte causée par un seul membre qui s'enfuit. Il doit donc bien connaître ses membres.
- **RG-31a** — Le bénéficiaire reverse la commission au responsable dans les **48 heures** suivant la réception de la cagnotte. À défaut, le responsable la **prélève sur la caution** du bénéficiaire, qui doit la reconstituer avant la date limite suivante (RG-33).

### 4.7 bis Confiance envers le responsable
- **RG-31b** — Pour créer une tontine **garantie**, le responsable doit avoir une **identité vérifiée** (pièce d'identité et numéro de téléphone).
- **RG-31c** — Un nouveau responsable ne peut créer que des **tontines simples**. Il peut créer une tontine garantie après avoir mené **un cycle complet sans incident**.
- **RG-31d** — Le montant garanti est **plafonné** au début (cagnotte de **200 000 F** maximum), puis le plafond augmente avec l'expérience du responsable (montant à affiner).
- **RG-31e** — Chaque membre voit en permanence **le montant détenu par le responsable** (cautions et pénalités).
- **RG-31f** — Le responsable accepte lui aussi un **engagement électronique**, qui sert de preuve en cas de litige.
- **RG-31g** — À la création, le responsable désigne un **suppléant** parmi les membres. Si le responsable ne répond plus pendant un délai défini (par exemple 7 jours après une date limite), le suppléant prend la gestion, et la tontine continue en **mode simple**.
- **RG-31h** — En cas de disparition du responsable, l'application met à disposition des membres l'**historique complet** et les engagements signés, pour leur permettre de porter plainte.

### 4.8 Caution et impayés
- **RG-32** — À l'inscription, chaque membre verse une **caution égale à une cotisation mensuelle**, gardée par le responsable.
- **RG-33** — Si un membre ne paie pas du tout un mois, sa caution sert à **compléter la cagnotte** du bénéficiaire. Il doit la **reconstituer** avant la date limite suivante, en plus de sa cotisation et de sa pénalité.
- **RG-34** — Après **deux mois impayés**, le membre est **suspendu** : il ne peut plus céder son tour ni se porter volontaire, et le responsable est alerté. S'il n'a pas encore reçu la cagnotte, son tour est mis en attente jusqu'au règlement de sa dette.
- **RG-35** — Dans une **tontine simple** (sans garantie), si la caution ne suffit pas, le bénéficiaire reçoit seulement ce qui a été payé. Le reste devient une **dette** du membre défaillant envers le bénéficiaire, avec pénalités.
- **RG-36** — En fin de cycle, la caution est **rendue** à chaque membre qui n'a aucune dette.
- **RG-37** — À l'inscription, chaque membre accepte un **engagement** électronique (horodaté) qui reprend les règles de la tontine. Il sert de preuve en cas de litige.

### 4.9 Départ d'un membre en cours de cycle
- **RG-38** — **Un membre qui n'a pas encore reçu** la cagnotte peut quitter la tontine :
  - son tour est **supprimé** et le cycle est **raccourci d'un mois** ;
  - chaque membre qui a **déjà reçu** la cagnotte pendant qu'il cotisait lui **rembourse une cotisation**, avec sa cotisation suivante ;
  - il récupère ainsi exactement ce qu'il a versé, moins ses éventuelles pénalités, plus sa caution. **Personne ne perd d'argent.**
  - Exemple : 5 membres à 10 000 F. Ali, prévu au 4e mois, part après 2 mois : il a versé 20 000 F. Les bénéficiaires des mois 1 et 2 lui rendent chacun 10 000 F, et le cycle dure 4 mois au lieu de 5.
- **RG-39** — **Un membre qui a déjà reçu** la cagnotte ne peut pas être remplacé (son remplaçant cotiserait sans jamais recevoir). Il doit **payer ses cotisations restantes**, en une fois ou selon le calendrier. Sa caution est utilisée en premier. À défaut, il est traité comme un impayé (RG-29 à RG-35).

### 4.10 Accès au compte et mot de passe oublié
Objectif : permettre de retrouver l'accès **sans frais d'envoi de SMS**.
- **RG-40** — **Connexion longue** : sur son téléphone, l'utilisateur reste connecté **90 jours**, pour avoir rarement besoin de son mot de passe.
- **RG-41** — **Réinitialisation par le responsable** : le responsable (ou le suppléant) d'une tontine peut générer, pour un membre de cette tontine, un **code à 6 chiffres** à usage unique, valable **15 minutes**. Il le transmet de vive voix ou par WhatsApp. Il ne voit jamais le mot de passe.
- **RG-42** — **Réinitialisation par email** : un utilisateur qui a renseigné son email peut recevoir lui-même un code par email. Le message affiché est toujours le même, que le numéro existe ou non (on ne révèle pas qui est inscrit).
- **RG-43** — Un code est refusé après **5 essais incorrects**. On ne peut pas demander plus de **3 codes par heure** pour un même compte.
- **RG-44** — Après une réinitialisation : le membre est **prévenu** ; toutes ses anciennes connexions sont **déconnectées** ; l'action est inscrite au **journal**.
- **RG-45** — Pendant les **24 heures** qui suivent une réinitialisation, les actions sensibles sont **bloquées** : confirmer ou refuser un paiement reçu, céder son tour, quitter une tontine. Cela limite les dégâts si un responsable malhonnête prenait le contrôle d'un compte.
- **Plus tard** : réinitialisation par SMS, quand l'application aura des revenus.

## 5. Paiements

Les membres paient principalement par **Orange Money** (et éventuellement d'autres moyens : Moov Money, carte).

**Principe retenu : l'application ne détient jamais l'argent.** Elle organise et enregistre les paiements,
mais l'argent circule directement entre les membres, par leurs moyens de paiement habituels.
Ce choix évite d'avoir à obtenir un agrément d'établissement de paiement (voir section 8).

Fonctionnement prévu, en deux étapes :

| Version | Fonctionnement |
|---|---|
| **V1 — Paiement déclaré** | Le membre paie avec son téléphone, puis saisit dans l'application la **référence de la transaction** Orange Money. Le destinataire (ou le responsable) **confirme la réception**, ou la **refuse** avec un motif. La date de **déclaration** fait foi pour le calcul des retards (RG-16). |
| **V2 — Paiement intégré** | Paiement lancé directement depuis l'application, grâce à l'API marchande d'Orange Money ou à un agrégateur de paiement. Nécessite un compte marchand et un contrat. |

**Circuit de l'argent :**
- les **cotisations** sont envoyées **directement au bénéficiaire du mois** ;
- le bénéficiaire reverse ensuite la **commission de 3 %** au responsable (tontine garantie) ;
- les **cautions** et les **pénalités** sont envoyées au **responsable**, qui les garde jusqu'à la fin du cycle et les redistribue selon les règles (RG-21, RG-22, RG-36).

> **Idée écartée pour la V1 : bloquer la cagnotte jusqu'à ce que la moitié du groupe ait payé.**
> Une fois l'argent envoyé sur le compte Orange Money du bénéficiaire, personne ne peut l'empêcher de le retirer.
> Bloquer des fonds suppose de les placer sous **séquestre** chez un prestataire de paiement agréé : à étudier pour la V2.

## 6. Fonctionnalités — priorisation (MoSCoW)

| Priorité | Fonctionnalités |
|---|---|
| **Must** (V1 indispensable) | Inscription et connexion · Mot de passe oublié (responsable, email) · Vérification d'identité du responsable · Suppléant · Créer une tontine (garantie ou simple, responsable participant ou non) · Caution, dettes et engagement électronique · Départ d'un membre et remboursements · Suivi des paiements du mois pour le responsable (payé / pas encore payé / en retard) avec appel direct · Inviter et rejoindre · Tableau de bord membre (paiements, retards, pénalités, tour) · Tableau de bord responsable · Déclaration et confirmation des paiements · Calcul automatique des retards et pénalités · Calendrier des tours selon l'ordre d'inscription · Cession de tour et volontariat · Redistribution des pénalités en fin de cycle · Rappels par notification dans l'application et par email |
| **Should** (important) | Application installable sur téléphone (PWA) avec notifications · Historique complet et exportable · Fonctionnement correct avec une connexion lente |
| **Could** (plus tard) | Paiement Orange Money intégré (V2) · Cagnotte sous séquestre chez un prestataire agréé · Rappels par SMS ou WhatsApp · Version anglaise · Application mobile native (React Native) |
| **Won't** (pas prévu) | L'application qui détient ou transfère l'argent elle-même · Prêts entre membres |

## 7. Exigences non fonctionnelles

### Sécurité (prioritaire : il s'agit d'argent)
- Mots de passe **chiffrés** (hachage bcrypt), jamais stockés en clair.
- Connexion sécurisée (**HTTPS**), sessions par jetons à durée limitée.
- Chaque utilisateur ne voit **que** les tontines dont il fait partie.
- Toute action importante (paiement confirmé, bénéficiaire validé…) est **tracée** : qui, quoi, quand. Rien n'est effacé.
- Sauvegardes régulières de la base de données.

### Fiabilité des calculs
- Les montants sont stockés en **francs CFA entiers** (pas de nombres à virgule, pour éviter les erreurs d'arrondi).
- Chaque règle de gestion (RG) est couverte par des **tests automatisés**.

### Utilisation
- Pensée **d'abord pour le téléphone** (mobile first), utilisable sur ordinateur.
- Légère et rapide, même avec une connexion 3G.
- Interface en **français** simple, pour des utilisateurs peu habitués aux applications.
- Identification par **numéro de téléphone** (plus courant que l'email au Burkina).

## 8. Contraintes légales (à vérifier)

Un projet réel qui touche à l'argent et aux données personnelles doit respecter la loi :
- **Données personnelles** : déclaration auprès de la **CIL** (Commission de l'Informatique et des Libertés du Burkina Faso), et politique de confidentialité claire. Seules les données nécessaires sont collectées (nom, téléphone, paiements) : l'application ne demande pas de justifier ses besoins.
- **Argent** : collecter ou transférer des fonds pour le compte d'autrui est une activité réglementée par la **BCEAO**. D'où le principe de la section 5 : l'application organise, mais ne détient pas l'argent.
- **Tontine garantie** : un responsable rémunéré pour garantir l'argent des membres exerce peut-être une activité encadrée. À vérifier.
- **Engagement électronique** : vérifier sa valeur de preuve en cas de litige.
- **Conditions d'utilisation** acceptées par chaque utilisateur à l'inscription.

> Avant l'ouverture au public, ces points seront vérifiés auprès d'un professionnel (juriste) ou des autorités concernées.

## 9. Architecture technique proposée

| Partie | Choix | Rôle |
|---|---|---|
| Interface web | **React + Vite** (installable en PWA) | Ce que voient les utilisateurs |
| API | **Node.js + Express** | Règles de gestion, sécurité, calculs |
| Base de données | **PostgreSQL** | Membres, tontines, paiements, pénalités |
| Tâches planifiées | Tâches automatiques quotidiennes | Rappels, détection des retards, fin de cycle |
| Emails | Service d'envoi d'emails | Rappels et notifications |
| Hébergement | Interface sur Vercel, API et base sur un hébergeur cloud | Mise en ligne |

## 10. Démarche et jalons

1. **Conception** : ce cahier des charges, puis le modèle de données (MCD), les parcours utilisateurs et les maquettes.
2. **Backend** : base de données, API, règles de gestion et tests.
3. **Frontend** : écrans membre et responsable.
4. **Pilote** : test réel avec **une vraie tontine** (famille ou amis), et recueil des retours.
5. **Ouverture** : corrections, vérifications légales, puis ouverture à d'autres tontines.

## 11. Points à valider

- [x] Destinataire des cotisations : **le bénéficiaire du mois** (section 5).
- [x] Membre qui ne paie pas : **caution + garantie du responsable** (sections 4.7 et 4.8).
- [x] Départ d'un membre : **règles RG-38 et RG-39**.
- [x] Responsable qui ne peut pas rembourser ou disparaît : **section 4.7 bis**.
- [x] Commission non reversée : **prélèvement sur la caution (RG-31a)**.
- [ ] Plafonds de garantie selon l'expérience du responsable (RG-31d).
- [ ] Vérifications légales de la section 8.
- [ ] Nom définitif de l'application (« E-Tontine » est un terme générique, difficile à protéger).
