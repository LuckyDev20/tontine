import { pool, transaction } from '../db/pool.js'
import { ErreurApi } from '../utils/erreurs.js'
import { genererCodeInvitation } from '../utils/codeInvitation.js'
import { premierDuMoisSuivant, plusTardif } from '../utils/dates.js'
import { genererCalendrier } from './calendrier.js'
import { verifierDroitGarantie, raisonsRefusGarantie, TAUX_COMMISSION_GARANTIE } from './regles.js'
import { config } from '../config.js'

// Lien à partager sur WhatsApp pour rejoindre une tontine
export const lienInvitation = (code) => `${config.frontendUrl}/rejoindre/${code}`

// ---------------------------------------------------------------------------
// Création d'une tontine (RG-01 à RG-04, RG-26 à RG-31d)
// ---------------------------------------------------------------------------
export async function creerTontine(responsableId, donnees) {
  const { nom, montantMensuel, nombreMembres, moisDebut, type, responsableParticipe } = donnees

  // Le mois de début doit être au moins le mois prochain
  if (moisDebut < premierDuMoisSuivant()) {
    throw new ErreurApi(400, 'Données invalides', [
      { champ: 'moisDebut', message: 'La tontine doit commencer au plus tôt le mois prochain' },
    ])
  }

  if (type === 'garantie') {
    const { rows } = await pool.query(
      `SELECT u.identite_verifiee,
              (SELECT count(*)::int FROM tontine t
                WHERE t.responsable_id = u.id AND t.statut = 'terminee') AS nombre_tontines_terminees
         FROM utilisateur u WHERE u.id = $1`,
      [responsableId],
    )
    verifierDroitGarantie({
      identiteVerifiee: rows[0].identite_verifiee,
      nombreTontinesTerminees: rows[0].nombre_tontines_terminees,
      cagnotte: montantMensuel * nombreMembres,
    })
  }

  const tauxCommission = type === 'garantie' ? TAUX_COMMISSION_GARANTIE : 0

  // Le code d'invitation est aléatoire : en cas de doublon (très improbable), on réessaie.
  for (let essai = 1; essai <= 3; essai++) {
    try {
      return await transaction(async (client) => {
        const { rows } = await client.query(
          `INSERT INTO tontine (nom, code_invitation, montant_mensuel, nombre_membres, date_debut,
                                type, taux_commission, responsable_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING *`,
          [nom, genererCodeInvitation(), montantMensuel, nombreMembres, moisDebut, type, tauxCommission, responsableId],
        )
        const tontine = rows[0]

        await client.query(
          `INSERT INTO journal (tontine_id, utilisateur_id, action, details) VALUES ($1, $2, 'creation_tontine', $3)`,
          [tontine.id, responsableId, { type, montantMensuel, nombreMembres }],
        )

        // RG-04 : s'il participe, le responsable est le premier membre inscrit
        if (responsableParticipe) {
          await ajouterMembre(client, tontine, responsableId, 1)
        }
        return { ...tontine, lien_invitation: lienInvitation(tontine.code_invitation) }
      })
    } catch (erreur) {
      const doublonDeCode = erreur.code === '23505' && erreur.constraint === 'tontine_code_invitation_key'
      if (!doublonDeCode || essai === 3) throw erreur
    }
  }
}

// Crée l'adhésion d'un membre et sa caution à verser (RG-32, RG-37).
async function ajouterMembre(client, tontine, utilisateurId, ordre) {
  const { rows } = await client.query(
    `INSERT INTO adhesion (tontine_id, utilisateur_id, ordre_inscription, engagement_accepte_le)
     VALUES ($1, $2, $3, now())
     RETURNING *`,
    [tontine.id, utilisateurId, ordre],
  )
  const adhesion = rows[0]

  await client.query(
    `INSERT INTO caution (adhesion_id, montant) VALUES ($1, $2)`,
    [adhesion.id, tontine.montant_mensuel],
  )
  await client.query(
    `INSERT INTO journal (tontine_id, utilisateur_id, action, details) VALUES ($1, $2, 'adhesion', $3)`,
    [tontine.id, utilisateurId, { ordre }],
  )
  return adhesion
}

// ---------------------------------------------------------------------------
// Aperçu d'une tontine avant de la rejoindre (à partir du code d'invitation)
// ---------------------------------------------------------------------------
export async function apercuInvitation(code) {
  const { rows } = await pool.query(
    `SELECT t.id, t.nom, t.montant_mensuel, t.nombre_membres, t.date_debut, t.jour_limite,
            t.type, t.taux_commission, t.statut,
            u.prenom AS responsable_prenom, u.nom AS responsable_nom,
            (SELECT count(*)::int FROM adhesion a WHERE a.tontine_id = t.id AND a.statut <> 'parti') AS nombre_inscrits
       FROM tontine t
       JOIN utilisateur u ON u.id = t.responsable_id
      WHERE t.code_invitation = $1`,
    [code],
  )
  if (!rows[0]) throw new ErreurApi(404, 'Aucune tontine ne correspond à ce code')
  const tontine = rows[0]
  return { ...tontine, places_restantes: tontine.nombre_membres - tontine.nombre_inscrits }
}

// ---------------------------------------------------------------------------
// Rejoindre une tontine avec son code (RG-03, RG-09, RG-32, RG-37)
// Quand le dernier membre arrive, la tontine démarre et le calendrier est créé.
// ---------------------------------------------------------------------------
export async function rejoindreTontine(utilisateurId, code) {
  return transaction(async (client) => {
    // FOR UPDATE verrouille la tontine jusqu'à la fin de la transaction :
    // si deux personnes rejoignent au même instant, elles passent l'une après l'autre,
    // et ne peuvent pas obtenir la même place ni dépasser le nombre de membres.
    const { rows } = await client.query(
      `SELECT * FROM tontine WHERE code_invitation = $1 FOR UPDATE`,
      [code],
    )
    const tontine = rows[0]
    if (!tontine) throw new ErreurApi(404, 'Aucune tontine ne correspond à ce code')
    if (tontine.statut !== 'en_attente') throw new ErreurApi(409, 'Cette tontine a déjà démarré')

    const { rows: membres } = await client.query(
      `SELECT utilisateur_id, statut, ordre_inscription FROM adhesion WHERE tontine_id = $1`,
      [tontine.id],
    )
    const dejaInscrit = membres.find((membre) => membre.utilisateur_id === utilisateurId)
    if (dejaInscrit) {
      throw new ErreurApi(409, dejaInscrit.statut === 'parti'
        ? 'Vous avez quitté cette tontine : vous ne pouvez pas la rejoindre à nouveau'
        : 'Vous faites déjà partie de cette tontine')
    }
    // Les membres partis avant le démarrage ne comptent plus
    const nombreInscrits = membres.filter((membre) => membre.statut !== 'parti').length
    if (nombreInscrits >= tontine.nombre_membres) {
      throw new ErreurApi(409, 'Cette tontine est complète')
    }
    const ordre = Math.max(0, ...membres.map((membre) => membre.ordre_inscription)) + 1

    const adhesion = await ajouterMembre(client, tontine, utilisateurId, ordre)

    // Le dernier membre vient d'arriver : la tontine démarre
    const demarree = nombreInscrits + 1 === tontine.nombre_membres
    if (demarree) await demarrerTontine(client, tontine)

    return { adhesion, tontineDemarree: demarree }
  })
}

// Démarre une tontine complète : crée le calendrier des tours (RG-08, RG-09).
async function demarrerTontine(client, tontine) {
  const { rows: adhesions } = await client.query(
    `SELECT id, ordre_inscription AS ordre FROM adhesion WHERE tontine_id = $1 AND statut <> 'parti'`,
    [tontine.id],
  )

  // Si le mois de début prévu est déjà passé (ou en cours), on commence le mois prochain
  const debut = plusTardif(tontine.date_debut, premierDuMoisSuivant())
  const tours = genererCalendrier({ debut, jourLimite: tontine.jour_limite, adhesions })

  for (const tour of tours) {
    await client.query(
      `INSERT INTO tour (tontine_id, numero, mois, date_limite, beneficiaire_id) VALUES ($1, $2, $3, $4, $5)`,
      [tontine.id, tour.numero, tour.mois, tour.dateLimite, tour.beneficiaireId],
    )
  }

  await client.query(
    `UPDATE tontine SET statut = 'en_cours', date_debut = $2 WHERE id = $1`,
    [tontine.id, debut],
  )
  await client.query(
    `INSERT INTO journal (tontine_id, action, details) VALUES ($1, 'demarrage', $2)`,
    [tontine.id, { debut, nombreTours: tours.length }],
  )
}

// ---------------------------------------------------------------------------
// Mes tontines : celles que je gère et celles dont je suis membre
// ---------------------------------------------------------------------------
export async function listerMesTontines(utilisateurId) {
  // Pour chaque tontine, on ajoute ce que l'écran « Mes tontines » affiche sur la carte :
  // le tour en cours, ma cotisation du mois, mon tour, et combien de membres ont payé.
  // LEFT JOIN LATERAL : pour chaque tontine, on va chercher SON tour en cours (s'il y en a un).
  const { rows } = await pool.query(
    `SELECT t.id, t.nom, t.montant_mensuel, t.nombre_membres, t.date_debut, t.jour_limite, t.type, t.statut,
            (t.responsable_id = $1) AS je_suis_responsable,
            (a.id IS NOT NULL) AS je_suis_membre,
            a.statut AS mon_statut,
            (SELECT count(*)::int FROM adhesion x WHERE x.tontine_id = t.id AND x.statut <> 'parti') AS nombre_inscrits,
            (SELECT count(*)::int FROM tour z WHERE z.tontine_id = t.id AND z.statut <> 'supprime') AS nombre_tours,
            tc.numero AS tour_numero, tc.mois AS tour_mois, tc.date_limite,
            mt.mois AS mon_tour_mois,
            c.montant_du AS ma_cotisation_montant,
            c.statut AS ma_cotisation_statut,
            EXISTS (SELECT 1 FROM paiement p
                     WHERE p.objet = 'cotisation' AND p.objet_id = c.id
                       AND p.confirme_le IS NULL AND p.rejete_le IS NULL) AS ma_cotisation_declaree,
            (SELECT count(*)::int FROM cotisation k
              WHERE k.tour_id = tc.id AND k.statut IN ('payee', 'payee_en_retard')) AS cotisations_payees,
            (SELECT count(*)::int FROM cotisation k WHERE k.tour_id = tc.id) AS cotisations_total
       FROM tontine t
       LEFT JOIN adhesion a ON a.tontine_id = t.id AND a.utilisateur_id = $1
       LEFT JOIN LATERAL (
              SELECT z.id, z.numero, z.mois, z.date_limite FROM tour z
               WHERE z.tontine_id = t.id AND z.statut = 'en_cours'
               ORDER BY z.numero DESC LIMIT 1
            ) tc ON true
       LEFT JOIN cotisation c ON c.tour_id = tc.id AND c.adhesion_id = a.id
       LEFT JOIN tour mt ON mt.beneficiaire_id = a.id AND mt.statut <> 'supprime'
      WHERE t.responsable_id = $1 OR t.suppleant_id = $1 OR a.id IS NOT NULL
      ORDER BY t.cree_le DESC`,
    [utilisateurId],
  )
  return rows
}

// ---------------------------------------------------------------------------
// Détail d'une tontine : informations, membres et calendrier
// ---------------------------------------------------------------------------
export async function detailTontine(utilisateurId, tontineId) {
  const { rows } = await pool.query(`SELECT * FROM tontine WHERE id = $1`, [tontineId])
  const tontine = rows[0]

  const estResponsable = tontine && Number(tontine.responsable_id) === Number(utilisateurId)
  const estSuppleant = tontine && Number(tontine.suppleant_id) === Number(utilisateurId)

  const adhesions = await pool.query(
    `SELECT a.id, a.ordre_inscription, a.statut, a.utilisateur_id, u.prenom, u.nom, u.telephone
       FROM adhesion a JOIN utilisateur u ON u.id = a.utilisateur_id
      WHERE a.tontine_id = $1
      ORDER BY a.ordre_inscription`,
    [tontineId],
  )
  const estMembre = adhesions.rows.some((a) => Number(a.utilisateur_id) === Number(utilisateurId))

  // On répond "introuvable" aussi quand on n'a pas accès : on ne révèle pas l'existence de la tontine
  if (!tontine || !(estResponsable || estSuppleant || estMembre)) {
    throw new ErreurApi(404, 'Tontine introuvable')
  }

  // RG-24b : seuls le responsable et le suppléant voient les numéros de téléphone
  const voitTelephones = estResponsable || estSuppleant
  const membres = adhesions.rows.map(({ telephone, utilisateur_id: _id, ...membre }) =>
    voitTelephones ? { ...membre, telephone } : membre,
  )

  const tours = await pool.query(
    `SELECT t.numero, t.mois, t.date_limite, t.statut, t.beneficiaire_id,
            u.prenom AS beneficiaire_prenom, u.nom AS beneficiaire_nom
       FROM tour t
       LEFT JOIN adhesion a ON a.id = t.beneficiaire_id
       LEFT JOIN utilisateur u ON u.id = a.utilisateur_id
      WHERE t.tontine_id = $1
      ORDER BY t.numero`,
    [tontineId],
  )

  return {
    tontine: {
      ...tontine,
      // Le code d'invitation n'est utile qu'au responsable, qui le partage
      code_invitation: estResponsable ? tontine.code_invitation : undefined,
      lien_invitation: estResponsable ? lienInvitation(tontine.code_invitation) : undefined,
    },
    mon_role: { responsable: estResponsable, suppleant: estSuppleant, membre: estMembre },
    membres,
    tours: tours.rows,
  }
}

// ---------------------------------------------------------------------------
// Ce que l'utilisateur a le droit de faire (sert à l'interface)
// ---------------------------------------------------------------------------
export async function droitsUtilisateur(utilisateurId) {
  const { rows } = await pool.query(
    `SELECT u.identite_verifiee,
            (SELECT count(*)::int FROM tontine t WHERE t.responsable_id = u.id AND t.statut = 'terminee') AS terminees
       FROM utilisateur u WHERE u.id = $1`,
    [utilisateurId],
  )
  // La cagnotte est vérifiée à la création : ici, on regarde seulement l'identité et l'expérience
  const raisons = raisonsRefusGarantie({
    identiteVerifiee: rows[0].identite_verifiee,
    nombreTontinesTerminees: rows[0].terminees,
    cagnotte: 0,
  })
  return { tontine_garantie: raisons.length === 0, raisons_refus_garantie: raisons }
}
