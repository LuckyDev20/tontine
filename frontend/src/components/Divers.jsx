import { useNavigate } from 'react-router'
import { Icone } from './Icone.jsx'

// Message encadré : erreur (rouge), info (bleu), attention (jaune) ou succès (vert)
export function Alerte({ type = 'info', icone, children }) {
  // role="alert" : un lecteur d'écran lit le message dès qu'il apparaît
  return (
    <div className={`alerte alerte--${type}`} role={type === 'erreur' ? 'alert' : 'status'}>
      {icone && <Icone nom={icone} />}
      <div>{children}</div>
    </div>
  )
}

// Flèche « retour » en haut des écrans secondaires
export function BoutonRetour({ vers }) {
  const naviguer = useNavigate()
  return (
    <button type="button" className="bouton-retour" onClick={() => naviguer(vers ?? -1)} aria-label="Retour">
      <Icone nom="retour" taille={24} />
    </button>
  )
}

// Bouton principal d'un formulaire, qui indique quand l'envoi est en cours
export function BoutonEnvoi({ variante = 'principal', envoi, texteEnvoi = 'Patientez…', children }) {
  return (
    <button type="submit" className={`bouton bouton--${variante}`} disabled={envoi} aria-busy={envoi}>
      {envoi ? texteEnvoi : children}
    </button>
  )
}
