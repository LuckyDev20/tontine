import { pool } from '../db/pool.js'
import { ErreurApi } from '../utils/erreurs.js'
import { aujourdhuiIso } from '../utils/dates.js'
import { situationCotisation } from './regles.js'

// Rôle d'un utilisateur dans une tontine. Erreur 404 s'il n'en fait pas partie.
export async function roleDans(utilisateurId, tontineId) {
  const { rows } = await pool.query(
    `SELECT t.responsable_id, t.suppleant_id,
            (SELECT a.id FROM adhesion a WHERE a.tontine_id = t.id AND a.utilisateur_id = $1) AS adhesion_id
       FROM tontine t WHERE t.id = $2`,
    [utilisateurId, tontineId],
  )
  const ligne = rows[0]
  const role = {
    responsable: ligne?.responsable_id === utilisateurId,
    suppleant: ligne?.suppleant_id === utilisateurId,
    adhesionId: ligne?.adhesion_id ?? null,
  }
  if (!ligne || !(role.responsable || role.suppleant || role.adhesionId)) {
    throw new ErreurApi(404, 'Tontine introuvable')
  }
  return role
}

// ---------------------------------------------------------------------------
// Suivi du mois en cours (RG-24b)
// - le responsable et le suppléant voient TOUS les membres, avec leur téléphone ;
// - un membre ne voit que SA propre situation.
// ---------------------------------------------------------------------------
export async function suiviDuMois(utilisateurId, tontineId, aujourdhui = aujourdhuiIso()) {
  const role = await roleDans(utilisateurId, tontineId)
  const gestionnaire = role.responsable || role.suppleant

  // Le tour en cours, sinon le prochain à venir
  const { rows: tours } = await pool.query(
    `SELECT t.id, t.numero, t.mois, t.date_limite, t.statut, t.cagnotte_remise_le,
            u.prenom AS beneficiaire_prenom, u.nom AS beneficiaire_nom
       FROM tour t
       LEFT JOIN adhesion a ON a.id = t.beneficiaire_id
       LEFT JOIN utilisateur u ON u.id = a.utilisateur_id
      WHERE t.tontine_id = $1 AND t.statut IN ('en_cours', 'a_venir')
      ORDER BY (t.statut = 'en_cours') DESC, t.numero
      LIMIT 1`,
    [tontineId],
  )
  const tour = tours[0] ?? null

  const { rows } = await pool.query(
    `SELECT a.id AS adhesion_id, a.ordre_inscription, a.statut AS statut_membre,
            u.prenom, u.nom, u.telephone,
            c.id AS cotisation_id, c.montant_du, c.statut AS statut_cotisation,
            EXISTS (SELECT 1 FROM paiement p
                     WHERE p.objet = 'cotisation' AND p.objet_id = c.id
                       AND p.confirme_le IS NULL AND p.rejete_le IS NULL) AS paiement_en_attente,
            ca.id AS caution_id, ca.statut AS statut_caution, ca.montant AS montant_caution,
            ca.montant_disponible AS caution_disponible,
            ca.montant - ca.montant_disponible AS caution_a_verser,
            EXISTS (SELECT 1 FROM paiement p WHERE p.objet = 'caution' AND p.objet_id = ca.id AND p.confirme_le IS NULL AND p.rejete_le IS NULL) AS caution_paiement_en_attente,
            COALESCE((SELECT json_agg(json_build_object('id', pe.id, 'montant', pe.montant,
                                                         'en_attente', EXISTS (SELECT 1 FROM paiement p WHERE p.objet = 'penalite' AND p.objet_id = pe.id AND p.confirme_le IS NULL AND p.rejete_le IS NULL)) ORDER BY pe.id)
                        FROM penalite pe WHERE pe.adhesion_id = a.id AND pe.statut = 'due'), '[]') AS penalites_dues,
            COALESCE((SELECT json_agg(json_build_object('id', d.id, 'montant', d.montant, 'motif', d.motif,
                                                        'creancier', uc.prenom || ' ' || uc.nom,
                                                        'creancier_telephone', uc.telephone,
                                                        'en_attente', EXISTS (SELECT 1 FROM paiement p WHERE p.objet = 'dette' AND p.objet_id = d.id AND p.confirme_le IS NULL AND p.rejete_le IS NULL)) ORDER BY d.id)
                        FROM dette d JOIN utilisateur uc ON uc.id = d.creancier_id
                       WHERE d.debiteur_id = a.id AND d.statut = 'ouverte'), '[]') AS dettes_ouvertes
       FROM adhesion a
       JOIN utilisateur u ON u.id = a.utilisateur_id
       LEFT JOIN cotisation c ON c.adhesion_id = a.id AND c.tour_id = $2
       LEFT JOIN caution ca ON ca.adhesion_id = a.id
      WHERE a.tontine_id = $1
        AND ($3::bigint IS NULL OR a.id = $3)
      ORDER BY a.ordre_inscription`,
    [tontineId, tour?.id ?? null, gestionnaire ? null : role.adhesionId],
  )

  const membres = rows.map(({ telephone, ...membre }) => ({
    ...membre,
    ...(gestionnaire ? { telephone } : {}),
    situation: membre.cotisation_id
      ? situationCotisation({
          statut: membre.statut_cotisation,
          paiementEnAttente: membre.paiement_en_attente,
          dateLimite: tour.date_limite,
          aujourdhui,
        })
      : 'pas_encore_ouverte',
  }))

  // Résumé pour le responsable : combien ont payé, et qui relancer
  const resume = gestionnaire && tour?.statut === 'en_cours'
    ? {
        payes: membres.filter((m) => m.situation === 'payee').length,
        en_attente_confirmation: membres.filter((m) => m.situation === 'en_attente_confirmation').length,
        a_relancer: membres
          .filter((m) => ['en_retard', 'impayee'].includes(m.situation))
          .map((m) => ({ prenom: m.prenom, nom: m.nom, telephone: m.telephone })),
      }
    : undefined

  // Le responsable voit ce qu'il doit lui-même verser (cautions, garanties, redistribution…)
  let versementsAFaire
  if (gestionnaire) {
    const { rows: versements } = await pool.query(
      `SELECT v.id, v.motif, v.montant, v.date_limite, u.prenom AS beneficiaire_prenom, u.nom AS beneficiaire_nom
         FROM versement v JOIN utilisateur u ON u.id = v.beneficiaire_id
        WHERE v.tontine_id = $1 AND v.statut = 'a_verser'
          AND NOT EXISTS (SELECT 1 FROM paiement p WHERE p.objet = 'versement' AND p.objet_id = v.id
                           AND p.confirme_le IS NULL AND p.rejete_le IS NULL)
        ORDER BY v.date_limite NULLS LAST, v.id`,
      [tontineId],
    )
    versementsAFaire = versements
  }

  // À qui payer, avec le numéro (pour Orange Money) : uniquement les personnes que l'utilisateur
  // doit payer lui-même. Le reste des numéros reste réservé au responsable (RG-24b).
  let payerA
  if (role.adhesionId) {
    const { rows: contacts } = await pool.query(
      `SELECT ub.prenom AS b_prenom, ub.nom AS b_nom, ub.telephone AS b_telephone,
              ur.prenom AS r_prenom, ur.nom AS r_nom, ur.telephone AS r_telephone
         FROM tontine tn
         JOIN utilisateur ur ON ur.id = tn.responsable_id
         LEFT JOIN tour t ON t.id = $2
         LEFT JOIN adhesion ab ON ab.id = t.beneficiaire_id
         LEFT JOIN utilisateur ub ON ub.id = ab.utilisateur_id
        WHERE tn.id = $1`,
      [tontineId, tour?.id ?? null],
    )
    const c = contacts[0]
    payerA = {
      // la cotisation du mois va au bénéficiaire
      cotisation: c.b_prenom ? { prenom: c.b_prenom, nom: c.b_nom, telephone: c.b_telephone } : null,
      // la caution et les pénalités vont au responsable
      responsable: { prenom: c.r_prenom, nom: c.r_nom, telephone: c.r_telephone },
    }
  }

  // Combien de membres ont payé ce mois-ci : visible par tous, sans dire qui (RG-24b)
  let compteDuMois
  if (tour?.statut === 'en_cours') {
    const { rows: compte } = await pool.query(
      `SELECT count(*) FILTER (WHERE statut IN ('payee', 'payee_en_retard'))::int AS payes, count(*)::int AS total
         FROM cotisation WHERE tour_id = $1`,
      [tour.id],
    )
    compteDuMois = compte[0]
  }

  // Ce que les autres me doivent (remboursements, impayés…)
  const { rows: mesCreances } = await pool.query(
    `SELECT d.id, d.motif, d.montant, u.prenom AS debiteur_prenom, u.nom AS debiteur_nom
       FROM dette d JOIN adhesion a ON a.id = d.debiteur_id JOIN utilisateur u ON u.id = a.utilisateur_id
      WHERE d.tontine_id = $1 AND d.creancier_id = $2 AND d.statut = 'ouverte'
      ORDER BY d.id`,
    [tontineId, utilisateurId],
  )

  return {
    tour, role, membres, resume, compte_du_mois: compteDuMois,
    payer_a: payerA, versements_a_faire: versementsAFaire, mes_creances: mesCreances,
  }
}
