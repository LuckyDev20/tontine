# Modèle de données — E-Tontine

> Version 1.0 — Décembre 2026
> Base de données : **PostgreSQL**
> Référence : [Cahier des charges](cahier-des-charges.md) (les numéros RG renvoient à ses règles de gestion)
> Schéma modifiable : [FigJam — E-Tontine, modèle de données](https://www.figma.com/board/iXp5ISL5UuxLIcEPgtGOzp)

---

## 1. Vue d'ensemble

```mermaid
erDiagram
    UTILISATEUR ||--o{ ADHESION : rejoint
    TONTINE ||--o{ ADHESION : regroupe
    UTILISATEUR ||--o{ TONTINE : gere
    UTILISATEUR ||..o{ TONTINE : supplee
    TONTINE ||--|{ TOUR : planifie
    ADHESION ||..o| TOUR : beneficie
    TOUR ||--|{ COTISATION : attend
    ADHESION ||--o{ COTISATION : doit
    UTILISATEUR ||--o{ PAIEMENT : effectue
    UTILISATEUR ||--o{ PAIEMENT : recoit
    ADHESION ||--o{ PENALITE : subit
    TOUR ||--o{ PENALITE : declenche
    ADHESION ||--o| CAUTION : depose
    ADHESION ||--o{ DETTE : doit
    UTILISATEUR ||--o{ DETTE : detient
    TOUR ||--o{ ECHANGE : concerne
    ADHESION ||--o{ ECHANGE : cede
    UTILISATEUR ||--o{ NOTIFICATION : recoit
    TONTINE ||--o{ JOURNAL : trace
```

**Comment lire les liens :**
- `||--o{` : « un… pour zéro ou plusieurs… ». Exemple : un utilisateur peut avoir zéro ou plusieurs adhésions.
- `||--|{` : « un… pour un ou plusieurs… ». Exemple : une tontine a au moins un tour.
- `||..o|` : « un… pour zéro ou un… ». Exemple : une adhésion bénéficie d'au plus un tour par cycle.

## 2. Choix importants

| Choix | Pourquoi |
|---|---|
| Une table **`adhesion`** entre `utilisateur` et `tontine` | Une personne peut être dans plusieurs tontines, et une tontine a plusieurs membres : c'est une relation **plusieurs à plusieurs**. La table `adhesion` porte aussi les informations propres à cette participation : place dans l'ordre, statut, engagement accepté. |
| Le responsable est un **lien direct** `tontine.responsable_id` | Il n'est pas obligé d'être membre (RG-04). S'il participe, il a **en plus** une adhésion. |
| Les montants sont des **entiers en FCFA** | Le franc CFA n'a pas de centimes, et les nombres à virgule causent des erreurs d'arrondi. |
| Le taux de commission est en **points de base** (300 = 3 %) | Pour rester en nombres entiers, même avec un taux comme 2,5 % (250). |
| On sépare **ce qui est dû** (`cotisation`, `penalite`, `caution`, `dette`) et **ce qui est payé** (`paiement`) | Le tableau de bord du responsable compare simplement les deux pour savoir qui a payé. Un paiement garde toujours sa preuve (référence Orange Money). |
| **Rien n'est supprimé** : on change un statut | Traçabilité exigée par le cahier des charges : un membre qui part passe au statut `parti`, il n'est pas effacé. |
| Une table **`journal`** | Enregistre chaque action importante : qui, quoi, quand. Sert de preuve en cas de litige (RG-31h). |

## 3. Les tables en détail

Conventions : chaque table a une clé primaire `id` ; les colonnes `*_id` sont des clés étrangères ; les dates sont en heure de Ouagadougou (GMT).

### `utilisateur` — toute personne qui a un compte
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| telephone | texte | **Unique**. Sert à se connecter |
| nom, prenom | texte | |
| email | texte | Facultatif, pour les rappels par email |
| mot_de_passe_hash | texte | Mot de passe **chiffré** (bcrypt), jamais en clair |
| identite_verifiee | booléen | Obligatoire pour créer une tontine garantie (RG-31b) |
| cree_le | date et heure | |

### `tontine`
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| nom | texte | |
| code_invitation | texte | **Unique**. Pour rejoindre la tontine (RG-03) |
| montant_mensuel | entier | En FCFA (RG-01) |
| nombre_membres | entier | Fixé par le responsable = nombre de mois du cycle (RG-02) |
| jour_limite | entier | 10 par défaut (RG-06) |
| date_debut | date | Premier mois du cycle |
| type | texte | `garantie` ou `simple` (RG-26) |
| taux_commission | entier | Points de base : 300 = 3 % (RG-27). 0 pour une tontine simple |
| statut | texte | `en_attente` (membres en cours d'inscription), `en_cours`, `terminee` |
| responsable_id | → utilisateur | Organisateur (RG-04) |
| suppleant_id | → utilisateur | Facultatif. Reprend la gestion si besoin (RG-31g) |
| cree_le | date et heure | |

### `adhesion` — la participation d'un utilisateur à une tontine
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| tontine_id | → tontine | |
| utilisateur_id | → utilisateur | Le couple (tontine, utilisateur) est **unique** |
| ordre_inscription | entier | 1, 2, 3… Détermine le tour initial (RG-09) |
| statut | texte | `actif`, `suspendu` (RG-34), `parti` (RG-38, RG-39) |
| engagement_accepte_le | date et heure | Engagement électronique (RG-37) |
| inscrit_le | date et heure | |

### `tour` — un mois du cycle
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| tontine_id | → tontine | |
| numero | entier | 1 à N. Le couple (tontine, numéro) est **unique** |
| mois | date | Premier jour du mois concerné |
| date_limite | date | Le 10 du mois (RG-06) |
| beneficiaire_id | → adhesion | Modifié en cas d'échange de tours (RG-12) |
| statut | texte | `a_venir`, `en_cours`, `cloture`, `supprime` (départ d'un membre, RG-38) |
| cagnotte_remise_le | date et heure | |

### `cotisation` — ce que chaque membre doit pour un tour
Créée automatiquement pour chaque membre actif au début de chaque tour (RG-05).

| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| tour_id | → tour | |
| adhesion_id | → adhesion | Le couple (tour, adhésion) est **unique** |
| montant_du | entier | Montant mensuel (les pénalités sont dans leur propre table) |
| statut | texte | `due`, `payee`, `payee_en_retard` (RG-16), `impayee` |

### `paiement` — chaque transfert d'argent déclaré
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| payeur_id | → utilisateur | |
| destinataire_id | → utilisateur | Bénéficiaire du mois, ou responsable (section 5) |
| objet | texte | `cotisation`, `penalite`, `caution`, `commission`, `dette`, `remboursement`, `redistribution` |
| objet_id | entier | Identifiant de la ligne réglée (la cotisation, la dette…) |
| montant | entier | En FCFA |
| moyen | texte | `orange_money`, `moov_money`, `especes`… |
| reference_transaction | texte | Référence Orange Money : la **preuve** du paiement |
| declare_le | date et heure | Quand le payeur l'a déclaré |
| confirme_le | date et heure | **Fait foi pour le calcul des retards** (section 5) |
| confirme_par | → utilisateur | Le destinataire ou le responsable |

### `penalite` — 5 % par retard
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| adhesion_id | → adhesion | |
| tour_retard_id | → tour | Le tour payé en retard (RG-16) |
| montant | entier | 5 % du montant mensuel (RG-17) |
| statut | texte | `due`, `payee`, `redistribuee` (RG-21, RG-22) |

### `caution` — une par adhésion
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| adhesion_id | → adhesion | **Unique** : une seule caution par adhésion |
| montant | entier | Une cotisation mensuelle (RG-32) |
| montant_disponible | entier | Diminue quand la caution est utilisée (RG-29, RG-31a, RG-33) |
| statut | texte | `a_verser`, `detenue`, `entamee`, `rendue` (RG-36) |

### `dette` — toute somme qu'un membre doit à quelqu'un
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| tontine_id | → tontine | |
| debiteur_id | → adhesion | Celui qui doit |
| creancier_id | → utilisateur | Celui à qui c'est dû : responsable, bénéficiaire ou membre parti |
| montant | entier | |
| motif | texte | `impaye` (RG-30, RG-35), `commission` (RG-31a), `remboursement_depart` (RG-38), `cotisations_restantes` (RG-39) |
| statut | texte | `ouverte`, `reglee` |
| cree_le, reglee_le | date et heure | |

### `echange` — cession d'un tour (RG-10 à RG-15)
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| tour_cede_id | → tour | Le mois cédé |
| cedant_id | → adhesion | Le membre qui cède |
| volontaire_id | → adhesion | Vide tant que personne ne s'est porté volontaire |
| statut | texte | `ouvert`, `en_attente_confirmation`, `confirme`, `annule` |
| ouvert_le, volontaire_le, confirme_le | date et heure | Le premier volontaire est retenu (RG-13) |

### `notification` — rappels et alertes (RG-23 à RG-25)
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| utilisateur_id | → utilisateur | |
| type | texte | `rappel_paiement`, `retard`, `echange`, `tour`… |
| message | texte | |
| lue | booléen | |
| cree_le | date et heure | |

### `journal` — traçabilité
| Colonne | Type | Remarque |
|---|---|---|
| id | entier | Clé primaire |
| tontine_id | → tontine | |
| utilisateur_id | → utilisateur | Qui a fait l'action |
| action | texte | Exemple : `paiement_confirme`, `echange_confirme`, `caution_utilisee` |
| details | JSON | Les données utiles de l'action |
| cree_le | date et heure | Jamais modifié, jamais supprimé |

## 4. Vérification par quelques scénarios

| Scénario | Ce qui se passe dans la base |
|---|---|
| Awa paie sa cotisation le 8 | Une ligne `paiement` (référence Orange Money) ; à la confirmation, la `cotisation` passe à `payee` |
| Issa paie le 13 | `cotisation` → `payee_en_retard` ; une `penalite` de 5 % est créée (RG-16, RG-17) |
| Moussa ne paie pas (tontine garantie) | `cotisation` → `impayee` ; sa `caution` est entamée ; le responsable complète ; une `dette` envers le responsable est créée (RG-29, RG-30) |
| Awa cède son tour de mars, Issa se porte volontaire | Un `echange` ; à la confirmation, les `beneficiaire_id` des deux `tour` sont inversés (RG-12) |
| Ali part avant d'avoir reçu | `adhesion` → `parti` ; son `tour` → `supprime` ; une `dette` `remboursement_depart` par bénéficiaire déjà servi (RG-38) |
| Fin du cycle | Les `penalite` payées sont partagées : une ligne `paiement` `redistribution` par membre ponctuel ; les `caution` sans dette sont rendues |
