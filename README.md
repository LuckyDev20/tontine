# E-Tontine

Application de gestion de tontine **solidaire et équitable**, pensée pour le Burkina Faso et l'Afrique de l'Ouest.

**👉 Démo en ligne : [ebf-tontine.vercel.app](https://ebf-tontine.vercel.app)** (application installable sur téléphone)

🧪 Phase pilote : l'application est utilisée par un premier groupe de testeurs.

> Hébergement gratuit : au premier accès après une pause, le serveur met environ une minute à se réveiller.

## Le principe

- Chaque membre cotise chaque mois ; la cagnotte est remise à un membre différent à chaque tour, selon l'**ordre d'inscription**.
- **Solidarité** : un membre peut céder son tour à un volontaire qui en a besoin.
- **Équité** : chaque retard coûte une pénalité de 5 %, et les pénalités sont redistribuées aux membres qui ont toujours payé à temps.
- **Sécurité** : caution, rappels automatiques, et tontine garantie par un responsable.
- L'application **organise et enregistre** les paiements (Orange Money) ; elle ne détient jamais l'argent.

## Technologies

- **React + Vite** pour l'interface, installable sur téléphone (PWA) — hébergée sur **Vercel**
- **Node.js + Express** pour l'API — hébergée sur **Render**
- **PostgreSQL** pour la base de données — hébergée sur **Neon**
- **GitHub Actions** pour les tâches quotidiennes (ouverture des mois, retards, rappels)

Détails du code : [backend](backend/README.md) · [frontend](frontend/README.md)

## Conception

- 📄 [Cahier des charges](docs/cahier-des-charges.md)
- 🗂️ [Modèle de données](docs/modele-de-donnees.md)
- 🧭 [Parcours utilisateurs et écrans](docs/parcours-utilisateurs.md)
- 🎨 [Maquettes de l'application sur Figma](https://www.figma.com/design/nEL6e5CMSVbXokjFSjkRzj)
- 🗺️ [Schéma de la base sur FigJam](https://www.figma.com/board/iXp5ISL5UuxLIcEPgtGOzp)
- 🚀 [Mise en ligne](docs/mise-en-ligne.md)

## Auteur

**Loukman Ouedraogo** — [portfolio](https://loukman-ouedraogo.vercel.app) · [GitHub](https://github.com/LuckyDev20)
