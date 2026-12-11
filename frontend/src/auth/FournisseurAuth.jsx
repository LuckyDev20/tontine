import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, jeton, EVENEMENT_DECONNEXION } from '../api/client.js'
import { ContexteAuth } from './contexte.js'

// Garde en mémoire QUI est connecté, et fournit les actions connecter / inscrire / déconnecter.
export function FournisseurAuth({ children }) {
  const [utilisateur, setUtilisateur] = useState(null)
  const [droits, setDroits] = useState(null)
  // S'il y a un jeton enregistré, on doit d'abord demander au serveur qui il désigne
  const [chargement, setChargement] = useState(() => Boolean(jeton.lire()))

  // Au démarrage : le jeton enregistré est-il toujours valable ?
  useEffect(() => {
    if (!jeton.lire()) return
    api('/auth/moi')
      .then((reponse) => {
        setUtilisateur(reponse.utilisateur)
        setDroits(reponse.droits)
      })
      .catch(() => jeton.effacer()) // jeton expiré ou refusé : on repart de zéro
      .finally(() => setChargement(false))
  }, [])

  // Si une requête est refusée (mot de passe changé ailleurs…), on se déconnecte
  useEffect(() => {
    const surDeconnexion = () => {
      setUtilisateur(null)
      setDroits(null)
    }
    window.addEventListener(EVENEMENT_DECONNEXION, surDeconnexion)
    return () => window.removeEventListener(EVENEMENT_DECONNEXION, surDeconnexion)
  }, [])

  // Après une connexion, une inscription ou un changement de mot de passe
  const ouvrirSession = useCallback((reponse) => {
    jeton.ecrire(reponse.jeton)
    setUtilisateur(reponse.utilisateur)
    // Les droits viennent de /auth/moi : on les charge sans faire attendre l'utilisateur
    api('/auth/moi').then((r) => setDroits(r.droits)).catch(() => {})
  }, [])

  const connecter = useCallback(async (telephone, motDePasse) => {
    ouvrirSession(await api('/auth/connexion', { methode: 'POST', corps: { telephone, motDePasse } }))
  }, [ouvrirSession])

  const inscrire = useCallback(async (donnees) => {
    ouvrirSession(await api('/auth/inscription', { methode: 'POST', corps: donnees }))
  }, [ouvrirSession])

  const deconnecter = useCallback(() => {
    jeton.effacer()
    setUtilisateur(null)
    setDroits(null)
  }, [])

  // useMemo : l'objet ne change que si l'une de ses valeurs change,
  // ce qui évite de redessiner inutilement tous les composants qui lisent le contexte
  const valeur = useMemo(
    () => ({ utilisateur, droits, chargement, connecter, inscrire, ouvrirSession, deconnecter }),
    [utilisateur, droits, chargement, connecter, inscrire, ouvrirSession, deconnecter],
  )

  return <ContexteAuth.Provider value={valeur}>{children}</ContexteAuth.Provider>
}
