-- =====================================================================
-- Migration 001 : schéma initial d'E-Tontine
-- Référence : docs/modele-de-donnees.md et docs/cahier-des-charges.md (RG-xx)
--
-- Principes :
-- - montants en FCFA, nombres entiers (pas de centimes, pas d'arrondis)
-- - dates avec fuseau horaire (TIMESTAMPTZ)
-- - les règles importantes sont aussi vérifiées par la base (CHECK, UNIQUE) :
--   même si le code a un bug, la base refuse les données incohérentes
-- - rien n'est supprimé : on change un statut
-- =====================================================================

-- ---------------------------------------------------------------------
-- utilisateur : toute personne qui a un compte
-- ---------------------------------------------------------------------
CREATE TABLE utilisateur (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  telephone          TEXT NOT NULL UNIQUE,                 -- sert à se connecter
  nom                TEXT NOT NULL,
  prenom             TEXT NOT NULL,
  email              TEXT UNIQUE,                          -- facultatif
  mot_de_passe_hash  TEXT NOT NULL,                        -- jamais le mot de passe en clair
  identite_verifiee  BOOLEAN NOT NULL DEFAULT false,       -- RG-31b
  cree_le            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- tontine
-- ---------------------------------------------------------------------
CREATE TABLE tontine (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom              TEXT NOT NULL,
  code_invitation  TEXT NOT NULL UNIQUE,                                    -- RG-03
  montant_mensuel  INTEGER NOT NULL CHECK (montant_mensuel > 0),            -- RG-01
  nombre_membres   INTEGER NOT NULL CHECK (nombre_membres >= 2),            -- RG-02
  jour_limite      INTEGER NOT NULL DEFAULT 10 CHECK (jour_limite BETWEEN 1 AND 28), -- RG-06
  date_debut       DATE NOT NULL CHECK (EXTRACT(DAY FROM date_debut) = 1),  -- toujours un 1er du mois
  type             TEXT NOT NULL CHECK (type IN ('garantie', 'simple')),    -- RG-26
  taux_commission  INTEGER NOT NULL DEFAULT 0
                   CHECK (taux_commission BETWEEN 0 AND 10000),             -- points de base : 300 = 3 % (RG-27)
  statut           TEXT NOT NULL DEFAULT 'en_attente'
                   CHECK (statut IN ('en_attente', 'en_cours', 'terminee')),
  responsable_id   BIGINT NOT NULL REFERENCES utilisateur (id),             -- RG-04
  suppleant_id     BIGINT REFERENCES utilisateur (id),                      -- RG-31g
  cree_le          TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- une tontine simple n'a pas de commission
  CONSTRAINT commission_seulement_si_garantie
    CHECK (type = 'garantie' OR taux_commission = 0),
  -- le suppléant ne peut pas être le responsable lui-même
  CONSTRAINT suppleant_different_du_responsable
    CHECK (suppleant_id IS NULL OR suppleant_id <> responsable_id)
);

-- ---------------------------------------------------------------------
-- adhesion : la participation d'un utilisateur à une tontine
-- ---------------------------------------------------------------------
CREATE TABLE adhesion (
  id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tontine_id             BIGINT NOT NULL REFERENCES tontine (id),
  utilisateur_id         BIGINT NOT NULL REFERENCES utilisateur (id),
  ordre_inscription      INTEGER NOT NULL CHECK (ordre_inscription >= 1),     -- RG-09
  statut                 TEXT NOT NULL DEFAULT 'actif'
                         CHECK (statut IN ('actif', 'suspendu', 'parti')),    -- RG-34, RG-38
  engagement_accepte_le  TIMESTAMPTZ NOT NULL,                                -- RG-37
  inscrit_le             TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (tontine_id, utilisateur_id),     -- on ne rejoint pas deux fois la même tontine
  UNIQUE (tontine_id, ordre_inscription)   -- deux membres ne peuvent pas avoir la même place
);
CREATE INDEX adhesion_utilisateur_idx ON adhesion (utilisateur_id);

-- ---------------------------------------------------------------------
-- tour : un mois du cycle
-- ---------------------------------------------------------------------
CREATE TABLE tour (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tontine_id          BIGINT NOT NULL REFERENCES tontine (id),
  numero              INTEGER NOT NULL CHECK (numero >= 1),
  mois                DATE NOT NULL CHECK (EXTRACT(DAY FROM mois) = 1),
  date_limite         DATE NOT NULL,                                          -- RG-06
  beneficiaire_id     BIGINT REFERENCES adhesion (id),
  statut              TEXT NOT NULL DEFAULT 'a_venir'
                      CHECK (statut IN ('a_venir', 'en_cours', 'cloture', 'supprime')),
  cagnotte_remise_le  TIMESTAMPTZ,

  UNIQUE (tontine_id, numero)
);
-- RG-08 : chaque membre reçoit exactement une fois par cycle.
-- Un même bénéficiaire ne peut donc apparaître que dans un seul tour (hors tours supprimés).
-- Remarque : lors d'un échange (RG-12), on vide d'abord un des deux tours, puis on fait l'échange.
CREATE UNIQUE INDEX tour_un_beneficiaire_par_cycle
  ON tour (beneficiaire_id)
  WHERE beneficiaire_id IS NOT NULL AND statut <> 'supprime';

-- ---------------------------------------------------------------------
-- cotisation : ce que chaque membre doit pour un tour (RG-05)
-- ---------------------------------------------------------------------
CREATE TABLE cotisation (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tour_id      BIGINT NOT NULL REFERENCES tour (id),
  adhesion_id  BIGINT NOT NULL REFERENCES adhesion (id),
  montant_du   INTEGER NOT NULL CHECK (montant_du > 0),
  statut       TEXT NOT NULL DEFAULT 'due'
               CHECK (statut IN ('due', 'payee', 'payee_en_retard', 'impayee')),  -- RG-16

  UNIQUE (tour_id, adhesion_id)   -- une seule cotisation par membre et par mois
);
CREATE INDEX cotisation_adhesion_idx ON cotisation (adhesion_id);

-- ---------------------------------------------------------------------
-- paiement : chaque transfert d'argent déclaré (section 5)
-- ---------------------------------------------------------------------
CREATE TABLE paiement (
  id                     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tontine_id             BIGINT NOT NULL REFERENCES tontine (id),
  payeur_id              BIGINT NOT NULL REFERENCES utilisateur (id),
  destinataire_id        BIGINT NOT NULL REFERENCES utilisateur (id),
  objet                  TEXT NOT NULL CHECK (objet IN (
                           'cotisation', 'penalite', 'caution', 'commission',
                           'dette', 'remboursement', 'redistribution')),
  objet_id               BIGINT,                 -- la ligne réglée (cotisation, dette…)
  montant                INTEGER NOT NULL CHECK (montant > 0),
  moyen                  TEXT NOT NULL CHECK (moyen IN ('orange_money', 'moov_money', 'carte', 'especes')),
  reference_transaction  TEXT,                   -- preuve du paiement
  declare_le             TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirme_le            TIMESTAMPTZ,            -- fait foi pour les retards
  confirme_par           BIGINT REFERENCES utilisateur (id),

  -- anti-fraude : une même référence Orange Money ne peut pas servir deux fois
  UNIQUE (moyen, reference_transaction),
  -- un paiement par mobile money doit avoir sa référence
  CONSTRAINT reference_obligatoire_mobile_money
    CHECK (moyen NOT IN ('orange_money', 'moov_money') OR reference_transaction IS NOT NULL),
  -- un paiement confirmé doit indiquer qui l'a confirmé
  CONSTRAINT confirmation_complete
    CHECK ((confirme_le IS NULL) = (confirme_par IS NULL))
);
CREATE INDEX paiement_tontine_idx ON paiement (tontine_id);

-- ---------------------------------------------------------------------
-- penalite : 5 % du montant mensuel par retard (RG-16 à RG-18)
-- ---------------------------------------------------------------------
CREATE TABLE penalite (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  adhesion_id     BIGINT NOT NULL REFERENCES adhesion (id),
  tour_retard_id  BIGINT NOT NULL REFERENCES tour (id),
  montant         INTEGER NOT NULL CHECK (montant > 0),
  statut          TEXT NOT NULL DEFAULT 'due'
                  CHECK (statut IN ('due', 'payee', 'redistribuee')),       -- RG-21, RG-22
  cree_le         TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (adhesion_id, tour_retard_id)   -- une seule pénalité par retard
);

-- ---------------------------------------------------------------------
-- caution : une par adhésion (RG-32)
-- ---------------------------------------------------------------------
CREATE TABLE caution (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  adhesion_id         BIGINT NOT NULL UNIQUE REFERENCES adhesion (id),
  montant             INTEGER NOT NULL CHECK (montant > 0),
  montant_disponible  INTEGER NOT NULL DEFAULT 0,
  statut              TEXT NOT NULL DEFAULT 'a_verser'
                      CHECK (statut IN ('a_verser', 'detenue', 'entamee', 'rendue')),  -- RG-33, RG-36

  CONSTRAINT disponible_coherent
    CHECK (montant_disponible BETWEEN 0 AND montant)
);

-- ---------------------------------------------------------------------
-- dette : toute somme qu'un membre doit à quelqu'un
-- ---------------------------------------------------------------------
CREATE TABLE dette (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tontine_id    BIGINT NOT NULL REFERENCES tontine (id),
  debiteur_id   BIGINT NOT NULL REFERENCES adhesion (id),
  creancier_id  BIGINT NOT NULL REFERENCES utilisateur (id),
  montant       INTEGER NOT NULL CHECK (montant > 0),
  motif         TEXT NOT NULL CHECK (motif IN (
                  'impaye',                  -- RG-30, RG-35
                  'commission',              -- RG-31a
                  'remboursement_depart',    -- RG-38
                  'cotisations_restantes')), -- RG-39
  statut        TEXT NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'reglee')),
  cree_le       TIMESTAMPTZ NOT NULL DEFAULT now(),
  reglee_le     TIMESTAMPTZ,

  CONSTRAINT reglement_coherent
    CHECK ((statut = 'reglee') = (reglee_le IS NOT NULL))
);
CREATE INDEX dette_debiteur_idx ON dette (debiteur_id);

-- ---------------------------------------------------------------------
-- echange : cession d'un tour (RG-10 à RG-15)
-- ---------------------------------------------------------------------
CREATE TABLE echange (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tour_cede_id   BIGINT NOT NULL REFERENCES tour (id),
  cedant_id      BIGINT NOT NULL REFERENCES adhesion (id),
  volontaire_id  BIGINT REFERENCES adhesion (id),
  statut         TEXT NOT NULL DEFAULT 'ouvert'
                 CHECK (statut IN ('ouvert', 'en_attente_confirmation', 'confirme', 'annule')),
  ouvert_le      TIMESTAMPTZ NOT NULL DEFAULT now(),
  volontaire_le  TIMESTAMPTZ,
  confirme_le    TIMESTAMPTZ,

  CONSTRAINT volontaire_different_du_cedant
    CHECK (volontaire_id IS NULL OR volontaire_id <> cedant_id)
);
-- un tour ne peut avoir qu'une seule cession en cours à la fois
CREATE UNIQUE INDEX echange_un_seul_en_cours
  ON echange (tour_cede_id)
  WHERE statut IN ('ouvert', 'en_attente_confirmation');

-- ---------------------------------------------------------------------
-- notification : rappels et alertes (RG-23 à RG-25)
-- ---------------------------------------------------------------------
CREATE TABLE notification (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  utilisateur_id  BIGINT NOT NULL REFERENCES utilisateur (id),
  tontine_id      BIGINT REFERENCES tontine (id),
  type            TEXT NOT NULL,
  message         TEXT NOT NULL,
  lue             BOOLEAN NOT NULL DEFAULT false,
  cree_le         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notification_non_lues_idx ON notification (utilisateur_id) WHERE NOT lue;

-- ---------------------------------------------------------------------
-- journal : traçabilité de toutes les actions importantes (RG-31h)
-- ---------------------------------------------------------------------
CREATE TABLE journal (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tontine_id      BIGINT REFERENCES tontine (id),
  utilisateur_id  BIGINT REFERENCES utilisateur (id),
  action          TEXT NOT NULL,
  details         JSONB NOT NULL DEFAULT '{}',
  cree_le         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX journal_tontine_idx ON journal (tontine_id, cree_le);
