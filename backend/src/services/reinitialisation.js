import bcrypt from 'bcryptjs'
import { pool, transaction } from '../db/pool.js'
import { config } from '../config.js'
import { ErreurApi } from '../utils/erreurs.js'
import { genererCodeChiffres, empreinteCode, empreintesEgales } from '../utils/codeReinitialisation.js'
import { notifier, journaliser } from './notifier.js'
import { envoyerEmail } from './email.js'
import { creerJeton, COUT_HACHAGE } from './auth.js'

// =====================================================================
// Mot de passe oublié, sans SMS (RG-40 à RG-45)
// =====================================================================

const DUREE_CODE_MINUTES = 15
const ESSAIS_MAXIMUM = 5
const CODES_PAR_HEURE = 3

// RG-43 : pas plus de 3 codes par heure pour un même compte
async function tropDeDemandes(client, utilisateurId) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS n FROM reinitialisation
      WHERE utilisateur_id = $1 AND cree_le > now() - interval '1 hour'`,
    [utilisateurId],
  )
  return rows[0].n >= CODES_PAR_HEURE
}

async function creerCode(client, { utilisateurId, canal, creePar = null, tontineId = null }) {
  // Un nouveau code annule les précédents
  await client.query(
    `UPDATE reinitialisation SET expire_le = now() WHERE utilisateur_id = $1 AND utilise_le IS NULL AND expire_le > now()`,
    [utilisateurId],
  )
  const code = genererCodeChiffres()
  const { rows } = await client.query(
    `INSERT INTO reinitialisation (utilisateur_id, canal, code_hash, cree_par, tontine_id, expire_le)
     VALUES ($1, $2, $3, $4, $5, now() + make_interval(mins => $6))
     RETURNING expire_le`,
    [utilisateurId, canal, empreinteCode(code, utilisateurId, config.jwtSecret), creePar, tontineId, DUREE_CODE_MINUTES],
  )
  return { code, expireLe: rows[0].expire_le }
}

// ---------------------------------------------------------------------------
// RG-41 : le responsable (ou le suppléant) génère un code pour un membre de SA tontine
// ---------------------------------------------------------------------------
export async function codeParResponsable(responsableId, { tontineId, adhesionId }) {
  return transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT a.utilisateur_id, u.prenom, u.nom, tn.nom AS tontine_nom, tn.responsable_id, tn.suppleant_id
         FROM adhesion a
         JOIN utilisateur u ON u.id = a.utilisateur_id
         JOIN tontine tn ON tn.id = a.tontine_id
        WHERE a.id = $1 AND a.tontine_id = $2 AND a.statut <> 'parti'`,
      [adhesionId, tontineId],
    )
    const membre = rows[0]
    if (!membre || ![membre.responsable_id, membre.suppleant_id].includes(responsableId)) {
      throw new ErreurApi(404, 'Membre introuvable')
    }
    if (membre.utilisateur_id === responsableId) {
      throw new ErreurApi(400, 'Vous ne pouvez pas réinitialiser votre propre accès de cette façon')
    }
    if (await tropDeDemandes(client, membre.utilisateur_id)) {
      throw new ErreurApi(429, 'Trop de codes demandés pour ce membre. Réessayez dans une heure.')
    }

    const { code, expireLe } = await creerCode(client, {
      utilisateurId: membre.utilisateur_id, canal: 'responsable', creePar: responsableId, tontineId,
    })
    // RG-44 : le membre est prévenu (s'il n'a rien demandé, il saura que quelqu'un a essayé)
    await notifier(client, {
      utilisateurId: membre.utilisateur_id, tontineId, type: 'securite',
      message: `Un code de réinitialisation de votre mot de passe a été généré par le responsable de « ${membre.tontine_nom} ». Si vous ne l'avez pas demandé, prévenez-le immédiatement.`,
    })
    await journaliser(client, {
      tontineId, utilisateurId: responsableId, action: 'code_reinitialisation_genere',
      details: { pour: membre.utilisateur_id },
    })
    return { code, expireLe, membre: { prenom: membre.prenom, nom: membre.nom } }
  })
}

// ---------------------------------------------------------------------------
// RG-42 : code envoyé par email. La réponse est TOUJOURS la même, pour ne pas révéler
// si un numéro est inscrit ou s'il a un email.
// ---------------------------------------------------------------------------
export const MESSAGE_DEMANDE_EMAIL = 'Si ce numéro correspond à un compte avec une adresse email, un code vient d\'y être envoyé.'

export async function codeParEmail(telephone) {
  const envoi = await transaction(async (client) => {
    const { rows } = await client.query(`SELECT id, prenom, email FROM utilisateur WHERE telephone = $1`, [telephone])
    const utilisateur = rows[0]
    if (!utilisateur?.email || (await tropDeDemandes(client, utilisateur.id))) return null
    const { code } = await creerCode(client, { utilisateurId: utilisateur.id, canal: 'email' })
    return { utilisateur, code }
  })

  if (envoi) {
    await envoyerEmail({
      a: envoi.utilisateur.email,
      sujet: 'Votre code E-Tontine',
      texte: `Bonjour ${envoi.utilisateur.prenom},\n\nVotre code pour choisir un nouveau mot de passe : ${envoi.code}\nIl est valable ${DUREE_CODE_MINUTES} minutes.\n\nSi vous n'avez rien demandé, ignorez ce message.`,
    })
  }
  return { message: MESSAGE_DEMANDE_EMAIL }
}

// ---------------------------------------------------------------------------
// Valider le code et choisir un nouveau mot de passe (RG-43, RG-44)
// ---------------------------------------------------------------------------
const CODE_INVALIDE = 'Code invalide ou expiré'

export async function validerCode({ telephone, code, nouveauMotDePasse }) {
  // Le hachage du mot de passe est lent (c'est voulu) : on le fait avant d'ouvrir la transaction
  const nouveauHash = await bcrypt.hash(nouveauMotDePasse, COUT_HACHAGE)

  const resultat = await transaction(async (client) => {
    const { rows: utilisateurs } = await client.query(`SELECT id FROM utilisateur WHERE telephone = $1`, [telephone])
    const utilisateur = utilisateurs[0]
    if (!utilisateur) return { erreur: CODE_INVALIDE }

    const { rows } = await client.query(
      `SELECT id, code_hash, tentatives FROM reinitialisation
        WHERE utilisateur_id = $1 AND utilise_le IS NULL AND expire_le > now() AND tentatives < $2
        ORDER BY cree_le DESC LIMIT 1
        FOR UPDATE`,
      [utilisateur.id, ESSAIS_MAXIMUM],
    )
    const demande = rows[0]
    if (!demande) return { erreur: CODE_INVALIDE }

    if (!empreintesEgales(demande.code_hash, empreinteCode(code, utilisateur.id, config.jwtSecret))) {
      // On compte l'essai raté : il doit être enregistré même si la requête échoue ensuite
      await client.query(`UPDATE reinitialisation SET tentatives = tentatives + 1 WHERE id = $1`, [demande.id])
      const restants = ESSAIS_MAXIMUM - demande.tentatives - 1
      return { erreur: restants > 0 ? `${CODE_INVALIDE}. Il vous reste ${restants} essai(s).` : `${CODE_INVALIDE}. Demandez un nouveau code.` }
    }

    await client.query(`UPDATE reinitialisation SET utilise_le = now() WHERE id = $1`, [demande.id])
    // RG-44 : changer mot_de_passe_modifie_le déconnecte toutes les anciennes sessions
    const { rows: misAJour } = await client.query(
      `UPDATE utilisateur
          SET mot_de_passe_hash = $2, mot_de_passe_modifie_le = now(), derniere_reinitialisation_le = now()
        WHERE id = $1
        RETURNING id, telephone, nom, prenom, email, identite_verifiee, cree_le`,
      [utilisateur.id, nouveauHash],
    )
    await notifier(client, {
      utilisateurId: utilisateur.id, type: 'securite',
      message: 'Votre mot de passe a été changé. Vos autres connexions ont été fermées. Par sécurité, certaines actions sont bloquées pendant 24 heures.',
    })
    await journaliser(client, { utilisateurId: utilisateur.id, action: 'mot_de_passe_reinitialise' })
    return { utilisateur: misAJour[0] }
  })

  if (resultat.erreur) throw new ErreurApi(400, resultat.erreur)
  return { utilisateur: resultat.utilisateur, jeton: creerJeton(resultat.utilisateur) }
}

// RG-45 : y a-t-il eu une réinitialisation il y a moins de 24 heures ?
export async function reinitialisationRecente(utilisateurId) {
  const { rows } = await pool.query(
    `SELECT derniere_reinitialisation_le > now() - interval '24 hours' AS recente FROM utilisateur WHERE id = $1`,
    [utilisateurId],
  )
  return rows[0]?.recente === true
}
