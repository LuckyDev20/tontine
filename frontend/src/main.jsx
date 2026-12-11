import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { FournisseurAuth } from './auth/FournisseurAuth.jsx'
import App from './App.jsx'
import { ReveilServeur } from './components/ReveilServeur.jsx'
import './index.css'

// Point d'entrée : on "emballe" l'application dans
// - BrowserRouter : gère les adresses (/connexion, /inscription…) sans recharger la page
// - FournisseurAuth : rend l'utilisateur connecté disponible dans tous les composants
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <FournisseurAuth>
        <App />
        <ReveilServeur />
      </FournisseurAuth>
    </BrowserRouter>
  </StrictMode>,
)
