import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { api } from '../api/client.js'
import { Icone } from './Icone.jsx'

// Événement à envoyer quand un chiffre des pastilles a pu changer (paiement confirmé…)
export const EVENEMENT_COMPTEURS = 'etontine:compteurs'

const ONGLETS = [
  { vers: '/', icone: 'maison', libelle: 'Mes tontines' },
  { vers: '/a-confirmer', icone: 'coche', libelle: 'À confirmer', compteur: 'paiements_a_confirmer' },
  { vers: '/notifications', icone: 'cloche', libelle: 'Notifications', compteur: 'notifications_non_lues' },
]

// Barre de navigation en bas de l'écran (composant « Barre de navigation » dans Figma)
function BarreNavigation() {
  const { pathname } = useLocation()
  const [compteurs, setCompteurs] = useState({})

  // On recharge les pastilles à chaque changement d'écran, et quand on nous le demande
  useEffect(() => {
    const charger = () => api('/notifications/compteurs').then(setCompteurs).catch(() => {})
    charger()
    window.addEventListener(EVENEMENT_COMPTEURS, charger)
    return () => window.removeEventListener(EVENEMENT_COMPTEURS, charger)
  }, [pathname])

  return (
    <nav className="navigation" aria-label="Navigation principale">
      {ONGLETS.map((onglet) => {
        const nombre = onglet.compteur ? compteurs[onglet.compteur] : 0
        return (
          // NavLink ajoute la classe "active" à l'onglet de l'écran affiché
          <NavLink key={onglet.vers} to={onglet.vers} end className="navigation__onglet">
            <span className="navigation__icone">
              <Icone nom={onglet.icone} taille={24} />
              {nombre > 0 && <span className="navigation__pastille">{nombre > 9 ? '9+' : nombre}</span>}
            </span>
            <span>{onglet.libelle}</span>
            {nombre > 0 && <span className="visuellement-cache">({nombre})</span>}
          </NavLink>
        )
      })}
    </nav>
  )
}

// Les écrans principaux ont la barre en bas ; les autres (formulaires) n'en ont pas
export function AvecNavigation({ children }) {
  return (
    <>
      {children}
      <BarreNavigation />
    </>
  )
}
