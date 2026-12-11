import { z } from 'zod'
import { normaliserTelephone } from '../utils/telephone.js'

// Les schémas décrivent la forme attendue des données envoyées à l'API.
// Tout ce qui n'est pas prévu ici est ignoré : un utilisateur ne peut pas, par exemple,
// s'inscrire en envoyant lui-même "identite_verifiee: true".

const telephone = z
  .string({ required_error: 'Le numéro de téléphone est obligatoire' })
  .transform((valeur, contexte) => {
    const numero = normaliserTelephone(valeur)
    if (!numero) {
      contexte.addIssue({ code: z.ZodIssueCode.custom, message: 'Numéro de téléphone invalide' })
      return z.NEVER
    }
    return numero
  })

export const schemaInscription = z.object({
  telephone,
  nom: z.string().trim().min(1, 'Le nom est obligatoire').max(100),
  prenom: z.string().trim().min(1, 'Le prénom est obligatoire').max(100),
  email: z.string().trim().toLowerCase().email('Adresse email invalide').optional(),
  motDePasse: z
    .string({ required_error: 'Le mot de passe est obligatoire' })
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .max(72, 'Le mot de passe ne doit pas dépasser 72 caractères'), // limite de bcrypt
})

export const schemaConnexion = z.object({
  telephone,
  motDePasse: z.string({ required_error: 'Le mot de passe est obligatoire' }).min(1),
})
