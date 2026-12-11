import { LogoSymbole } from './Logo.jsx'

// Affiché pendant que l'application vérifie la session
export function Chargement() {
  return (
    <div className="chargement" role="status">
      <LogoSymbole taille={64} />
      <span className="visuellement-cache">Chargement…</span>
    </div>
  )
}
