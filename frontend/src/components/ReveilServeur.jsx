import { useEffect, useState } from 'react'
import { EVENEMENT_LENTEUR } from '../api/client.js'

// Bandeau affiché quand le serveur met du temps à répondre (il se réveille).
export function ReveilServeur() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const surLenteur = (evenement) => setVisible(evenement.detail)
    window.addEventListener(EVENEMENT_LENTEUR, surLenteur)
    return () => window.removeEventListener(EVENEMENT_LENTEUR, surLenteur)
  }, [])

  if (!visible) return null
  return (
    <div className="reveil" role="status">
      <span className="reveil__point" aria-hidden="true" />
      Le serveur se réveille, cela peut prendre jusqu’à une minute…
    </div>
  )
}
