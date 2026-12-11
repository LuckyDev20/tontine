-- =====================================================================
-- Migration 003 : impayés, garantie, commission, échanges, départs, fin de cycle
-- =====================================================================

-- ---------------------------------------------------------------------
-- versement : ce que le RESPONSABLE doit verser à un membre
--   - caution      : la caution d'un membre défaillant, reversée au bénéficiaire (RG-29, RG-33)
--   - garantie     : le complément payé par le responsable d'une tontine garantie (RG-29)
--   - redistribution : la part des pénalités d'un membre ponctuel, en fin de cycle (RG-21, RG-22)
--   - restitution_caution : la caution rendue en fin de cycle ou au départ (RG-36, RG-38)
-- ---------------------------------------------------------------------
CREATE TABLE versement (
  id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tontine_id             BIGINT NOT NULL REFERENCES tontine (id),
  tour_id                BIGINT REFERENCES tour (id),
  beneficiaire_id        BIGINT NOT NULL REFERENCES utilisateur (id),     -- qui reçoit l'argent
  adhesion_concernee_id  BIGINT NOT NULL REFERENCES adhesion (id),        -- le membre concerné
  montant                INTEGER NOT NULL CHECK (montant > 0),
  motif                  TEXT NOT NULL CHECK (motif IN ('caution', 'garantie', 'redistribution', 'restitution_caution')),
  statut                 TEXT NOT NULL DEFAULT 'a_verser' CHECK (statut IN ('a_verser', 'verse')),
  date_limite            DATE,
  cree_le                TIMESTAMPTZ NOT NULL DEFAULT now(),
  verse_le               TIMESTAMPTZ
);
-- Jamais deux fois le même versement (les tâches automatiques peuvent tourner plusieurs fois)
CREATE UNIQUE INDEX versement_unique
  ON versement (motif, adhesion_concernee_id, COALESCE(tour_id, 0));

-- Le responsable peut maintenant déclarer un "versement"
ALTER TABLE paiement DROP CONSTRAINT paiement_objet_check;
ALTER TABLE paiement ADD CONSTRAINT paiement_objet_check CHECK (objet IN (
  'cotisation', 'penalite', 'caution', 'commission', 'dette', 'remboursement', 'redistribution', 'versement'));

-- ---------------------------------------------------------------------
-- dette : on note le mois concerné et une date d'échéance
-- ---------------------------------------------------------------------
ALTER TABLE dette
  ADD COLUMN tour_id BIGINT REFERENCES tour (id),
  ADD COLUMN date_echeance DATE;   -- ex. la commission est due sous 48 heures (RG-31a)

-- Jamais deux fois la même dette pour le même mois
CREATE UNIQUE INDEX dette_unique
  ON dette (debiteur_id, creancier_id, motif, tour_id)
  WHERE tour_id IS NOT NULL;
