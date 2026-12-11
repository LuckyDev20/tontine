-- =====================================================================
-- Migration 004 : accès au compte et mot de passe oublié (RG-40 à RG-45)
-- =====================================================================

ALTER TABLE utilisateur
  -- Les connexions ouvertes AVANT cette date ne sont plus valables (RG-44)
  ADD COLUMN mot_de_passe_modifie_le TIMESTAMPTZ,
  -- Sert à bloquer les actions sensibles pendant 24 heures (RG-45)
  ADD COLUMN derniere_reinitialisation_le TIMESTAMPTZ;

-- Les codes de réinitialisation. Le code lui-même n'est jamais stocké : seulement son empreinte.
CREATE TABLE reinitialisation (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  utilisateur_id  BIGINT NOT NULL REFERENCES utilisateur (id),
  canal           TEXT NOT NULL CHECK (canal IN ('responsable', 'email')),
  code_hash       TEXT NOT NULL,
  cree_par        BIGINT REFERENCES utilisateur (id),    -- le responsable qui l'a généré
  tontine_id      BIGINT REFERENCES tontine (id),
  cree_le         TIMESTAMPTZ NOT NULL DEFAULT now(),
  expire_le       TIMESTAMPTZ NOT NULL,                  -- 15 minutes (RG-41)
  utilise_le      TIMESTAMPTZ,
  tentatives      INTEGER NOT NULL DEFAULT 0 CHECK (tentatives >= 0)  -- 5 essais maximum (RG-43)
);
CREATE INDEX reinitialisation_utilisateur_idx ON reinitialisation (utilisateur_id, cree_le);
