import { Navigate, Route, Routes } from 'react-router'
import { RouteProtegee, RoutePublique } from './components/Routes.jsx'
import Bienvenue from './pages/Bienvenue.jsx'
import Connexion from './pages/Connexion.jsx'
import Inscription from './pages/Inscription.jsx'
import MotDePasseOublie from './pages/MotDePasseOublie.jsx'
import DemandeEmail from './pages/DemandeEmail.jsx'
import NouveauMotDePasse from './pages/NouveauMotDePasse.jsx'
import Accueil from './pages/Accueil.jsx'

// La carte des écrans de l'application : à chaque adresse, son écran.
export default function App() {
  return (
    <Routes>
      {/* Écrans réservés aux personnes connectées */}
      <Route path="/" element={<RouteProtegee><Accueil /></RouteProtegee>} />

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
