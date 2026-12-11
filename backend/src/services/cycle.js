import { transaction } from '../db/pool.js'
import { TAUX_PENALITE } from './regles.js'

// =====================================================================
// Tâches automatiques du cycle mensuel.
//
// Toutes les fonctions reçoivent la date du jour ("AAAA-MM-JJ") en paramètre, au lieu de
// lire l'horloge : on peut ainsi SIMULER n'importe quelle date pour tester
// (par exemple : « que se passe-t-il le 11 janvier ? »).
//
// Elles sont "idempotentes" : les lancer deux fois le même jour ne crée aucun doublon
// (grâce aux contraintes UNIQUE et à ON CONFLICT DO NOTHING).
// =====================================================================

export async function executerTachesDuJour(aujourdhui) {
  return transaction(async (client) => ({
    toursOuverts: await ouvrirTours(client, aujourdhui),
    penalitesCreees: await detecterRetards(client, aujourdhui),
    toursClotures: await cloturerTours(client, aujourdhui),
    notificationsEnvoyees: await envoyerRappels(client, aujourdhui),
  }))
}

// 1. Le mois commence : le tour passe "en cours" et chaque membre reçoit sa cotisation à payer (RG-05).
//    Les membres suspendus cotisent aussi ; seuls ceux qui sont partis ne cotisent plus.
async function ouvrirTours(client, aujourdhui) {
  const { rows } = await client.query(
    `WITH ouverts AS (
       UPDATE tour SET statut = 'en_cours'
        WHERE statut = 'a_venir' AND mois <= $1::date
        RETURNING id, tontine_id
     ), cotisations AS (
       INSERT INTO cotisation (tour_id, adhesion_id, montant_du)
       SELECT o.id, a.id, t.montant_mensuel
         FROM ouverts o
         JOIN tontine t ON t.id = o.tontine_id
         JOIN adhesion a ON a.tontine_id = o.tontine_id AND a.statut IN ('actif', 'suspendu')
       ON CONFLICT (tour_id, adhesion_id) DO NOTHING
       RETURNING id
     )
     SELECT (SELECT count(*) FROM ouverts)::int AS nombre`,
    [aujourdhui],
  )
  return rows[0].nombre
}

// 2. La date limite est passée : chaque cotisation encore due reçoit une pénalité de 5 % (RG-16, RG-17).
//    Exception : le membre qui a DÉCLARÉ son paiement à temps (en attente de confirmation)
//    n'est pas pénalisé.
async function detecterRetards(client, aujourdhui) {
  const { rowCount } = await client.query(
    `INSERT INTO penalite (adhesion_id, tour_retard_id, montant)
     SELECT c.adhesion_id, c.tour_id, round(tn.montant_mensuel * $2::int / 10000.0)::int
       FROM cotisation c
       JOIN tour t ON t.id = c.tour_id
       JOIN tontine tn ON tn.id = t.tontine_id
      WHERE c.statut = 'due'
        AND t.date_limite < $1::date
        AND NOT EXISTS (
          SELECT 1 FROM paiement p
           WHERE p.objet = 'cotisation' AND p.objet_id = c.id
             AND p.rejete_le IS NULL
             AND (p.declare_le AT TIME ZONE 'UTC')::date <= t.date_limite
        )
     ON CONFLICT (adhesion_id, tour_retard_id) DO NOTHING`,
    [aujourdhui, TAUX_PENALITE],
  )
  return rowCount
}

// 3. Le mois suivant commence : le tour est clôturé, et les cotisations toujours dues
//    deviennent "impayées" (RG-33 ; la caution et la garantie seront traitées dans une prochaine étape).
async function cloturerTours(client, aujourdhui) {
  const { rows } = await client.query(
    `WITH clos AS (
       UPDATE tour SET statut = 'cloture'
        WHERE statut = 'en_cours' AND (mois + interval '1 month')::date <= $1::date
        RETURNING id
     ), impayees AS (
       UPDATE cotisation SET statut = 'impayee'
        WHERE tour_id IN (SELECT id FROM clos) AND statut = 'due'
        RETURNING id
     )
     SELECT (SELECT count(*) FROM clos)::int AS nombre`,
    [aujourdhui],
  )
  return rows[0].nombre
}

// 4. Rappels (RG-23) : 5 jours avant, la veille et le jour de la date limite.
//    Alerte de retard avec le montant de la pénalité (RG-24).
async function envoyerRappels(client, aujourdhui) {
  // Les montants sont écrits avec des espaces : 10000 → "10 000"
  const montant = (colonne) => `replace(to_char(${colonne}, 'FM999,999,999'), ',', ' ')`

  const rappels = await client.query(
    `INSERT INTO notification (utilisateur_id, tontine_id, type, message, cle)
     SELECT a.utilisateur_id, tn.id, 'rappel_paiement',
            format('Rappel : votre cotisation de %s F pour « %s » est à payer %s (date limite : %s).',
                   ${montant('c.montant_du')}, tn.nom,
                   CASE t.date_limite - $1::date
                     WHEN 5 THEN 'dans 5 jours'
                     WHEN 1 THEN 'demain'
                     ELSE 'aujourd''hui' END,
                   to_char(t.date_limite, 'DD/MM/YYYY')),
            format('rappel-j%s-cotisation-%s', t.date_limite - $1::date, c.id)
       FROM cotisation c
       JOIN tour t ON t.id = c.tour_id
       JOIN tontine tn ON tn.id = t.tontine_id
       JOIN adhesion a ON a.id = c.adhesion_id
      WHERE c.statut = 'due'
        AND t.date_limite - $1::date IN (5, 1, 0)
        AND NOT EXISTS (
          SELECT 1 FROM paiement p
           WHERE p.objet = 'cotisation' AND p.objet_id = c.id
             AND p.confirme_le IS NULL AND p.rejete_le IS NULL
        )
     ON CONFLICT (cle) DO NOTHING`,
    [aujourdhui],
  )

  const alertes = await client.query(
    `INSERT INTO notification (utilisateur_id, tontine_id, type, message, cle)
     SELECT a.utilisateur_id, tn.id, 'retard',
            format('Votre cotisation de %s pour « %s » est en retard : une pénalité de %s F s''ajoute. Payez au plus vite pour éviter d''autres frais.',
                   to_char(t.mois, 'MM/YYYY'), tn.nom, ${montant('pe.montant')}),
            format('retard-penalite-%s', pe.id)
       FROM penalite pe
       JOIN tour t ON t.id = pe.tour_retard_id
       JOIN tontine tn ON tn.id = t.tontine_id
       JOIN adhesion a ON a.id = pe.adhesion_id
      WHERE pe.statut = 'due'
     ON CONFLICT (cle) DO NOTHING`,
  )

  return rappels.rowCount + alertes.rowCount
}
