import { pool, transaction } from '../db/pool.js'
import { ErreurApi } from '../utils/erreurs.js'
import { ajouterMois, aujourdhuiIso } from '../utils/dates.js'
import { notifier, journaliser } from './notifier.js'
import { roleDans } from './suivi.js'

// =====================================================================
// Échange de tours (RG-10 à RG-15)
// Un membre cède son tour du mois PROCHAIN ; le premier volontaire qui n'a pas encore
// reçu la cagnotte prend sa place, et lui donne la sienne. Le responsable confirme.
// =====================================================================

const moisTexte = (moisIso) => `${moisIso.slice(5, 7)}/${moisIso.slice(0, 4)}`

// Le tour "à venir" d'une adhésion (null si elle a déjà reçu la cagnotte)
async function tourAVenir(client, adhesionId) {
  const { rows } = await client.query(
    `SELECT id, mois FROM tour WHERE beneficiaire_id = $1 AND statut = 'a_venir'`,
    [adhesionId],
  )
  return rows[0] ?? null
}

async function membresActifs(client, tontineId) {
  const { rows } = await client.query(
    `SELECT a.id, a.utilisateur_id, u.prenom
       FROM adhesion a JOIN utilisateur u ON u.id = a.utilisateur_id
      WHERE a.tontine_id = $1 AND a.statut = 'actif'`,
    [tontineId],
  )
  return rows
}

// ---------------------------------------------------------------------------
// Céder son tour du mois prochain (RG-10, RG-11)
// ---------------------------------------------------------------------------
export async function cederTour(utilisateurId, tontineId, aujourdhui = aujourdhuiIso()) {
  const role = await roleDans(utilisateurId, tontineId)
  if (!role.adhesionId) throw new ErreurApi(403, 'Seuls les membres peuvent céder un tour')

  return transaction(async (client) => {
    const { rows: adhesions } = await client.query(
      `SELECT a.statut, u.prenom, tn.nom AS tontine_nom
         FROM adhesion a JOIN utilisateur u ON u.id = a.utilisateur_id JOIN tontine tn ON tn.id = a.tontine_id
        WHERE a.id = $1`,
      [role.adhesionId],
    )
    if (adhesions[0].statut !== 'actif') throw new ErreurApi(409, 'Un membre suspendu ne peut pas céder son tour')

    const tour = await tourAVenir(client, role.adhesionId)
    const moisProchain = ajouterMois(`${aujourdhui.slice(0, 7)}-01`, 1)
    if (!tour || tour.mois !== moisProchain) {
      throw new ErreurApi(409, 'Vous ne pouvez céder que votre tour du mois prochain, avant la fin du mois en cours')
    }

    let echange
    try {
      const { rows } = await client.query(
        `INSERT INTO echange (tour_cede_id, cedant_id) VALUES ($1, $2) RETURNING *`,
        [tour.id, role.adhesionId],
      )
      echange = rows[0]
    } catch (erreur) {
      if (erreur.constraint === 'echange_un_seul_en_cours') throw new ErreurApi(409, 'Vous avez déjà proposé de céder ce tour')
      throw erreur
    }

    // RG-11 : on prévient les membres qui n'ont pas encore reçu, ils peuvent se porter volontaires
    for (const membre of await membresActifs(client, tontineId)) {
      if (membre.id === role.adhesionId || !(await tourAVenir(client, membre.id))) continue
      await notifier(client, {
        utilisateurId: membre.utilisateur_id, tontineId, type: 'echange',
        message: `${adhesions[0].prenom} cède son tour de ${moisTexte(tour.mois)} dans « ${adhesions[0].tontine_nom} ». Vous en avez besoin ? Portez-vous volontaire : le premier volontaire est retenu.`,
        cle: `echange-ouvert-${echange.id}-${membre.id}`,
      })
    }
    await journaliser(client, { tontineId, utilisateurId, action: 'echange_ouvert', details: { echangeId: echange.id, tourId: tour.id } })
    return echange
  })
}

// ---------------------------------------------------------------------------
// Se porter volontaire (RG-11, RG-13 : le premier volontaire est retenu)
// ---------------------------------------------------------------------------
export async function seProposer(utilisateurId, echangeId) {
  return transaction(async (client) => {
    // Verrou : si deux volontaires arrivent en même temps, seul le premier passe
    const { rows } = await client.query(
      `SELECT e.*, t.tontine_id FROM echange e JOIN tour t ON t.id = e.tour_cede_id WHERE e.id = $1 FOR UPDATE OF e`,
      [echangeId],
    )
    const echange = rows[0]
    const role = echange ? await roleDans(utilisateurId, echange.tontine_id).catch(() => null) : null
    if (!echange || !role?.adhesionId) throw new ErreurApi(404, 'Échange introuvable')
    if (echange.statut !== 'ouvert') throw new ErreurApi(409, 'Un volontaire a déjà été trouvé, ou l\'échange est terminé')
    if (echange.cedant_id === role.adhesionId) throw new ErreurApi(409, 'Vous ne pouvez pas vous porter volontaire pour votre propre tour')

    const { rows: adhesions } = await client.query(`SELECT statut FROM adhesion WHERE id = $1`, [role.adhesionId])
    if (adhesions[0].statut !== 'actif') throw new ErreurApi(409, 'Un membre suspendu ne peut pas se porter volontaire')
    if (!(await tourAVenir(client, role.adhesionId))) {
      throw new ErreurApi(409, 'Seuls les membres qui n\'ont pas encore reçu la cagnotte peuvent se porter volontaires')
    }

    const { rows: misAJour } = await client.query(
      `UPDATE echange SET volontaire_id = $2, volontaire_le = now(), statut = 'en_attente_confirmation'
        WHERE id = $1 RETURNING *`,
      [echangeId, role.adhesionId],
    )
    const { rows: tn } = await client.query(`SELECT responsable_id, nom FROM tontine WHERE id = $1`, [echange.tontine_id])
    await notifier(client, {
      utilisateurId: tn[0].responsable_id, tontineId: echange.tontine_id, type: 'echange',
      message: `Un volontaire s'est proposé pour un échange de tours dans « ${tn[0].nom} ». Confirmez l'échange.`,
      cle: `echange-volontaire-${echangeId}`,
    })
    await journaliser(client, { tontineId: echange.tontine_id, utilisateurId, action: 'echange_volontaire', details: { echangeId } })
    return misAJour[0]
  })
}

// ---------------------------------------------------------------------------
// Confirmer l'échange (responsable ou suppléant) : les deux tours sont échangés (RG-12, RG-15)
// ---------------------------------------------------------------------------
export async function confirmerEchange(utilisateurId, echangeId) {
  return transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT e.*, t.tontine_id, t.statut AS tour_statut, t.mois,
              tn.responsable_id, tn.suppleant_id, tn.nom AS tontine_nom
         FROM echange e
         JOIN tour t ON t.id = e.tour_cede_id
         JOIN tontine tn ON tn.id = t.tontine_id
        WHERE e.id = $1
        FOR UPDATE OF e`,
      [echangeId],
    )
    const echange = rows[0]
    if (!echange || ![echange.responsable_id, echange.suppleant_id].includes(utilisateurId)) {
      throw new ErreurApi(404, 'Échange introuvable')
    }
    if (echange.statut !== 'en_attente_confirmation') throw new ErreurApi(409, 'Cet échange n\'attend pas de confirmation')
    if (echange.tour_statut !== 'a_venir') throw new ErreurApi(409, 'Le mois cédé a déjà commencé')

    const tourVolontaire = await tourAVenir(client, echange.volontaire_id)
    if (!tourVolontaire) throw new ErreurApi(409, 'Le volontaire n\'a plus de tour à venir')

    // L'échange : on vide d'abord un tour, car un même membre ne peut jamais
    // apparaître dans deux tours à la fois (contrainte RG-08 de la base)
    await client.query(`UPDATE tour SET beneficiaire_id = NULL WHERE id = $1`, [echange.tour_cede_id])
    await client.query(`UPDATE tour SET beneficiaire_id = $2 WHERE id = $1`, [tourVolontaire.id, echange.cedant_id])
    await client.query(`UPDATE tour SET beneficiaire_id = $2 WHERE id = $1`, [echange.tour_cede_id, echange.volontaire_id])

    const { rows: misAJour } = await client.query(
      `UPDATE echange SET statut = 'confirme', confirme_le = now() WHERE id = $1 RETURNING *`,
      [echangeId],
    )

    // RG-15 : tout le monde est prévenu
    const noms = await client.query(
      `SELECT a.id, u.prenom FROM adhesion a JOIN utilisateur u ON u.id = a.utilisateur_id WHERE a.id IN ($1, $2)`,
      [echange.cedant_id, echange.volontaire_id],
    )
    const prenom = Object.fromEntries(noms.rows.map((n) => [n.id, n.prenom]))
    for (const membre of await membresActifs(client, echange.tontine_id)) {
      await notifier(client, {
        utilisateurId: membre.utilisateur_id, tontineId: echange.tontine_id, type: 'echange',
        message: `Échange de tours dans « ${echange.tontine_nom} » : ${prenom[echange.volontaire_id]} reçoit la cagnotte en ${moisTexte(echange.mois)}, et ${prenom[echange.cedant_id]} en ${moisTexte(tourVolontaire.mois)}.`,
        cle: `echange-confirme-${echangeId}-${membre.id}`,
      })
    }
    await journaliser(client, {
      tontineId: echange.tontine_id, utilisateurId, action: 'echange_confirme',
      details: { echangeId, tourCede: echange.tour_cede_id, tourVolontaire: tourVolontaire.id },
    })
    return misAJour[0]
  })
}

// ---------------------------------------------------------------------------
// Annuler (le membre qui cède change d'avis, ou le responsable refuse l'échange)
// ---------------------------------------------------------------------------
export async function annulerEchange(utilisateurId, echangeId) {
  return transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT e.*, t.tontine_id, tn.responsable_id, tn.suppleant_id, a.utilisateur_id AS cedant_utilisateur_id
         FROM echange e
         JOIN tour t ON t.id = e.tour_cede_id
         JOIN tontine tn ON tn.id = t.tontine_id
         JOIN adhesion a ON a.id = e.cedant_id
        WHERE e.id = $1
        FOR UPDATE OF e`,
      [echangeId],
    )
    const echange = rows[0]
    const autorise = echange && [echange.cedant_utilisateur_id, echange.responsable_id, echange.suppleant_id].includes(utilisateurId)
    if (!autorise) throw new ErreurApi(404, 'Échange introuvable')
    if (!['ouvert', 'en_attente_confirmation'].includes(echange.statut)) throw new ErreurApi(409, 'Cet échange est déjà terminé')

    const { rows: misAJour } = await client.query(`UPDATE echange SET statut = 'annule' WHERE id = $1 RETURNING *`, [echangeId])
    await journaliser(client, { tontineId: echange.tontine_id, utilisateurId, action: 'echange_annule', details: { echangeId } })
    return misAJour[0]
  })
}

// Les échanges d'une tontine
export async function listerEchanges(utilisateurId, tontineId) {
  await roleDans(utilisateurId, tontineId)
  const { rows } = await pool.query(
    `SELECT e.id, e.statut, e.ouvert_le, e.confirme_le, t.mois AS mois_cede,
            uc.prenom AS cedant_prenom, uv.prenom AS volontaire_prenom
       FROM echange e
       JOIN tour t ON t.id = e.tour_cede_id
       JOIN adhesion ac ON ac.id = e.cedant_id JOIN utilisateur uc ON uc.id = ac.utilisateur_id
       LEFT JOIN adhesion av ON av.id = e.volontaire_id LEFT JOIN utilisateur uv ON uv.id = av.utilisateur_id
      WHERE t.tontine_id = $1
      ORDER BY e.ouvert_le DESC`,
    [tontineId],
  )
  return rows
}
