import { Navigate, Route, Routes } from 'react-router'
import { RouteProtegee, RoutePublique } from './components/Routes.jsx'
import { AvecNavigation } from './components/Navigation.jsx'
import Bienvenue from './pages/Bienvenue.jsx'
import Connexion from './pages/Connexion.jsx'
import Inscription from './pages/Inscription.jsx'
import MotDePasseOublie from './pages/MotDePasseOublie.jsx'
import DemandeEmail from './pages/DemandeEmail.jsx'
import NouveauMotDePasse from './pages/NouveauMotDePasse.jsx'
import Accueil from './pages/Accueil.jsx'
import CreerTontine from './pages/CreerTontine.jsx'
import Rejoindre from './pages/Rejoindre.jsx'
import RejoindreCode from './pages/RejoindreCode.jsx'
import Notifications from './pages/Notifications.jsx'
import AConfirmer from './pages/AConfirmer.jsx'
import Tontine from './pages/Tontine.jsx'
import CodeMembre from './pages/CodeMembre.jsx'

// La carte des écrans de l'application : à chaque adresse, son écran.
export default function App() {
  return (
    <Routes>
      {/* Écrans principaux, avec la barre de navigation en bas */}
      <Route path="/" element={<RouteProtegee><AvecNavigation><Accueil /></AvecNavigation></RouteProtegee>} />
      <Route path="/a-confirmer" element={<RouteProtegee><AvecNavigation><AConfirmer /></AvecNavigation></RouteProtegee>} />
      <Route path="/notifications" element={<RouteProtegee><AvecNavigation><Notifications /></AvecNavigation></RouteProtegee>} />
      <Route path="/tontines/:id" element={<RouteProtegee><AvecNavigation><Tontine /></AvecNavigation></RouteProtegee>} />

      {/* Autres écrans réservés aux personnes connectées */}
      <Route path="/creer" element={<RouteProtegee><CreerTontine /></RouteProtegee>} />
      <Route path="/rejoindre" element={<RouteProtegee><Rejoindre /></RouteProtegee>} />
      {/* ":code" est un paramètre : /rejoindre/K7MPQ2XA → code = "K7MPQ2XA" (lu avec useParams) */}
      <Route path="/rejoindre/:code" element={<RouteProtegee><RejoindreCode /></RouteProtegee>} />
      <Route path="/tontines/:id/membres/:adhesionId/code" element={<RouteProtegee><CodeMembre /></RouteProtegee>} />

      {/* Écrans pour les personnes NON connectées (sinon, retour à l'accueil) */}
      <Route path="/bienvenue" element={<RoutePublique><Bienvenue /></RoutePublique>} />
      <Route path="/connexion" element={<RoutePublique><Connexion /></RoutePublique>} />
      <Route path="/inscription" element={<RoutePublique><Inscription /></RoutePublique>} />

      {/* Mot de passe oublié : accessible dans tous les cas */}
      <Route path="/mot-de-passe-oublie" element={<MotDePasseOublie />} />
      <Route path="/mot-de-passe-oublie/email" element={<DemandeEmail />} />
      <Route path="/nouveau-mot-de-passe" element={<NouveauMotDePasse />} />

      {/* Adresse inconnue : retour à l'accueil */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
