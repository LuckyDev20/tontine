-- =====================================================================
-- Migration 002 : cycle mensuel (paiements, rappels)
-- =====================================================================

-- Un destinataire peut REFUSER un paiement déclaré (s'il n'a rien reçu, ou une mauvaise somme)
ALTER TABLE paiement
  ADD COLUMN rejete_le    TIMESTAMPTZ,
  ADD COLUMN motif_rejet  TEXT,
  ADD CONSTRAINT pas_confirme_et_rejete CHECK (confirme_le IS NULL OR rejete_le IS NULL);

-- Une seule déclaration EN ATTENTE à la fois pour une même dette (cotisation, pénalité, caution)
CREATE UNIQUE INDEX paiement_un_seul_en_attente
  ON paiement (objet, objet_id)
  WHERE confirme_le IS NULL AND rejete_le IS NULL;

-- Et un seul paiement CONFIRMÉ : on ne paie pas deux fois la même chose
CREATE UNIQUE INDEX paiement_un_seul_confirme
  ON paiement (objet, objet_id)
  WHERE confirme_le IS NOT NULL;

-- Chaque notification a une clé unique (ex. "rappel-j1-cotisation-42") :
-- les tâches automatiques peuvent tourner plusieurs fois par jour sans envoyer de doublons.
ALTER TABLE notification ADD COLUMN cle TEXT UNIQUE;
