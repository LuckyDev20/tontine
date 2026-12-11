import { Link } from 'react-router'
import { Badge } from './Badge.jsx'
import { formaterMontant } from '../utils/format.js'
import { formaterJourMois, formaterMoisAnnee } from '../utils/dates.js'
import { statutDeMaCotisation } from '../utils/statut.js'

// Une carte de l'écran « Mes tontines » (E4).
// Elle s'adapte : tontine en attente de membres, en cours (membre et/ou responsable), terminée.
export function CarteTontine({ tontine: t }) {
  const statut = statutDeMaCotisation(t)
  const aPayer = statut === 'a_payer' || statut === 'en_retard'

  // Ligne d'informations : "10 000 F / mois · 10 membres · tour 2 sur 10"
  const infos = [`${formaterMontant(t.montant_mensuel)} / mois`, `${t.nombre_membres} membres`]
  if (t.tour_numero) infos.push(`tour ${t.tour_numero} sur ${t.nombre_tours}`)
  if (t.je_suis_responsable) infos.push('vous êtes responsable')

  if (t.statut === 'en_attente') {
    return (
      <Link to={`/tontines/${t.id}`} className="carte carte--tontine carte--lien">
        <h2 className="carte__titre">{t.nom}</h2>
        <p className="texte-petit">
          En attente des membres : {t.nombre_inscrits} inscrit{t.nombre_inscrits > 1 ? 's' : ''} sur {t.nombre_membres}
        </p>
      </Link>
    )
  }

  const pourcentage = t.cotisations_total ? Math.round((t.cotisations_payees / t.cotisations_total) * 100) : 0

  return (
    <Link to={`/tontines/${t.id}`} className="carte carte--tontine carte--lien">
      <div className="carte__haut">
        <h2 className="carte__titre">{t.nom}</h2>
        {statut && <Badge statut={statut} />}
      </div>
      <p className="texte-petit">{infos.join(' · ')}</p>

      {t.statut === 'terminee' && <p className="texte-petit">Cycle terminé.</p>}

      {/* Tout le monde est inscrit, mais le premier mois n'a pas encore commencé */}
      {t.statut === 'en_cours' && !t.tour_numero && (
        <p className="texte-petit texte-petit--fonce">
          Tout le monde est inscrit · premier tour en {formaterMoisAnnee(t.date_debut)}
        </p>
      )}

      {/* Encadré orange : ce que j'ai à payer ce mois-ci */}
      {aPayer && (
        <div className={`encadre ${statut === 'en_retard' ? 'encadre--retard' : 'encadre--a-payer'}`}>
          <p className="encadre__titre">
            {statut === 'en_retard' ? 'En retard : ' : 'À payer : '}
            {formaterMontant(t.ma_cotisation_montant)}
            {statut === 'en_retard' ? ` (limite le ${formaterJourMois(t.date_limite)})` : ` avant le ${formaterJourMois(t.date_limite)}`}
          </p>
          {t.mon_tour_mois && <p className="encadre__texte">Votre tour : {formaterMoisAnnee(t.mon_tour_mois)}</p>}
        </div>
      )}
      {!aPayer && t.mon_tour_mois && t.statut === 'en_cours' && (
        <p className="texte-petit">Votre tour : {formaterMoisAnnee(t.mon_tour_mois)}</p>
      )}

      {/* Pour le responsable : qui a payé ce mois-ci */}
      {t.je_suis_responsable && t.statut === 'en_cours' && t.cotisations_total > 0 && (
        <div className="progression">
          <div
            className="progression__barre"
            role="progressbar"
            aria-valuenow={pourcentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Cotisations payées ce mois"
          >
            <span style={{ width: `${pourcentage}%` }} />
          </div>
          <p className="texte-petit texte-petit--fonce">
            {t.cotisations_payees} membre{t.cotisations_payees > 1 ? 's' : ''} sur {t.cotisations_total} ont payé ce mois
          </p>
        </div>
      )}
    </Link>
  )
}
