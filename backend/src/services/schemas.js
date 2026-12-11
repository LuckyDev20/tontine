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

const nouveauMotDePasse = z
  .string({ required_error: 'Le mot de passe est obligatoire' })
  .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
  .max(72, 'Le mot de passe ne doit pas dépasser 72 caractères')

export const schemaCodeResponsable = z.object({
  tontineId: z.number({ required_error: 'tontineId est obligatoire' }).int().positive(),
  adhesionId: z.number({ required_error: 'adhesionId est obligatoire' }).int().positive(),
})

export const schemaDemandeEmail = z.object({ telephone })

export const schemaValidationCode = z.object({
  telephone,
  // On accepte "482 913" ou "482913"
  code: z.string({ required_error: 'Le code est obligatoire' })
    .transform((v) => v.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, 'Le code contient 6 chiffres')),
  nouveauMotDePasse,
})

export const schemaConnexion = z.object({
  telephone,
  motDePasse: z.string({ required_error: 'Le mot de passe est obligatoire' }).min(1),
})

// ----- Tontines -----

export const schemaCreationTontine = z
  .object({
    nom: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères').max(100),
    montantMensuel: z
      .number({ required_error: 'Le montant mensuel est obligatoire', invalid_type_error: 'Le montant doit être un nombre' })
      .int('Le montant doit être un nombre entier de francs CFA')
      .min(500, 'Le montant mensuel minimum est de 500 F')
      .max(10_000_000, 'Le montant mensuel maximum est de 10 000 000 F'),
    nombreMembres: z
      .number({ required_error: 'Le nombre de membres est obligatoire' })
      .int()
      .min(2, 'Il faut au moins 2 membres')
      .max(100, 'Une tontine ne peut pas dépasser 100 membres'),
    // Mois de début, au format "AAAA-MM" (exemple : "2027-01")
    moisDebut: z
      .string({ required_error: 'Le mois de début est obligatoire' })
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Le mois de début doit être au format AAAA-MM')
      .transform((mois) => `${mois}-01`),
    type: z.enum(['garantie', 'simple'], { errorMap: () => ({ message: 'Le type doit être "garantie" ou "simple"' }) }),
    responsableParticipe: z.boolean().default(false), // RG-04
    accepterEngagement: z.boolean().optional(),
  })
  // S'il participe, le responsable accepte l'engagement comme tous les membres (RG-37)
  .refine((donnees) => !donnees.responsableParticipe || donnees.accepterEngagement === true, {
    message: 'Pour participer à votre tontine, vous devez accepter l\'engagement',
    path: ['accepterEngagement'],
  })

const code = z
  .string({ required_error: 'Le code d\'invitation est obligatoire' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{8}$/, 'Le code d\'invitation contient 8 lettres ou chiffres')

export const schemaCode = z.object({ code })

export const schemaRejoindre = z.object({
  code,
  accepterEngagement: z.literal(true, {
    errorMap: () => ({ message: 'Vous devez accepter l\'engagement pour rejoindre la tontine' }),
  }),
})

export const schemaId = z.object({
  id: z.coerce.number().int().positive('Identifiant invalide'),
})

// ----- Paiements -----

export const schemaDeclaration = z
  .object({
    objet: z.enum(['cotisation', 'penalite', 'caution', 'dette', 'versement'], {
      errorMap: () => ({ message: 'Type de paiement inconnu (cotisation, penalite, caution, dette ou versement)' }),
    }),
    objetId: z.number({ required_error: 'objetId est obligatoire' }).int().positive(),
    moyen: z.enum(['orange_money', 'moov_money', 'carte', 'especes'], {
      errorMap: () => ({ message: 'Moyen de paiement inconnu' }),
    }),
    reference: z.string().trim().min(4, 'Référence trop courte').max(100).optional(),
  })
  // Pour Orange Money et Moov Money, la référence reçue par SMS est la preuve du paiement
  .refine((d) => !['orange_money', 'moov_money'].includes(d.moyen) || d.reference, {
    message: 'La référence de la transaction est obligatoire pour un paiement mobile',
    path: ['reference'],
  })

export const schemaRejet = z.object({
  motif: z.string({ required_error: 'Indiquez pourquoi vous refusez ce paiement' }).trim().min(3).max(300),
})

// ----- Échanges, suppléant -----

export const schemaSuppleant = z.object({
  adhesionId: z.number({ required_error: 'adhesionId est obligatoire' }).int().positive(),
})
