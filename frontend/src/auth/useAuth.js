import { useContext } from 'react'
import { ContexteAuth } from './contexte.js'

// Hook à utiliser dans les composants :
//   const { utilisateur, connecter, deconnecter } = useAuth()
export function useAuth() {
  const valeur = useContext(ContexteAuth)
  if (!valeur) throw new Error('useAuth doit être utilisé à l\'intérieur de <FournisseurAuth>')
  return valeur
}
