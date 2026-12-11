import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth.js'
import { Chargement } from './Chargement.jsx'

// Protège un écran : si personne n'est connecté, on envoie vers l'écran de bienvenue.
// On retient l'adresse demandée ("depuis") pour y revenir après la connexion
// (utile plus tard pour les liens d'invitation /rejoindre/CODE).
export function RouteProtegee({ children }) {
  const { utilisateur, chargement } = useAuth()
  const location = useLocation()

  if (chargement) return <Chargement />
  if (!utilisateur) return <Navigate to="/bienvenue" replace state={{ depuis: location.pathname }} />
  return children
}

// Écrans pour les visiteurs (bienvenue, connexion, inscription) :
// une personne déjà connectée n'a rien à y faire.
export function RoutePublique({ children }) {
  const { utilisateur, chargement } = useAuth()
  const location = useLocation()

  if (chargement) return <Chargement />
  if (utilisateur) return <Navigate to={location.state?.depuis ?? '/'} replace />
  return children
}
