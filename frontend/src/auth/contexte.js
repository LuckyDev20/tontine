import { createContext } from 'react'

// Le "contexte" est une boîte partagée : FournisseurAuth la remplit,
// et n'importe quel composant peut la lire avec useAuth(), sans passer par les props.
export const ContexteAuth = createContext(null)
