import { formaterMontant } from '../../utils/format.js'
import { formaterMoisAnnee } from '../../utils/dates.js'

const ETATS = { cloture: 'Reçu', en_cours: 'En cours', a_venir: 'À venir' }

// Onglet « Calendrier » : qui reçoit la cagnotte, et quand (RG-08, RG-09)
export function OngletCalendrier({ detail, adhesionId }) {
  const { tontine } = detail
  const tours = detail.tours.filter((t) => t.statut !== 'supprime')
  const cagnotte = tontine.montant_mensuel * tontine.nombre_membres
  const recu = cagnotte - Math.round((cagnotte * tontine.taux_commission) / 10000)

  if (tours.length === 0) {
    return (
      <div className="carte">
        <p className="texte-fort">Calendrier pas encore fixé</p>
        <p className="texte-petit">Il sera créé quand tous les membres auront rejoint la tontine, dans l’ordre d’inscription.</p>
      </div>
    )
  }

  return (
    <>
      <p className="texte-petit">Chaque mois, un membre reçoit {formaterMontant(recu)}.</p>
      <ol className="calendrier">
        {tours.map((t) => {
          const moi = t.beneficiaire_id === adhesionId
          return (
            <li key={t.numero} className={`calendrier__tour calendrier__tour--${t.statut}${moi ? ' calendrier__tour--moi' : ''}`}>
              <span className="calendrier__numero">{t.numero}</span>
              <div className="calendrier__texte">
                <p className="texte-fort">{formaterMoisAnnee(t.mois)}</p>
                <p className="texte-petit">
                  {t.beneficiaire_prenom ? `${t.beneficiaire_prenom} ${t.beneficiaire_nom}` : 'Bénéficiaire à désigner'}
                  {moi && ' (vous)'}
                </p>
              </div>
              <span className={`etat etat--${t.statut}`}>{ETATS[t.statut] ?? t.statut}</span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
