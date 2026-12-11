import { useCallback, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { api } from '../api/client.js'
import { Alerte, BoutonRetour } from '../components/Divers.jsx'
import { DeclarerPaiement } from '../components/DeclarerPaiement.jsx'
import { EVENEMENT_COMPTEURS } from '../components/Navigation.jsx'
import { OngletCeMois } from '../components/tontine/OngletCeMois.jsx'
import { OngletCalendrier } from '../components/tontine/OngletCalendrier.jsx'
import { OngletMembres } from '../components/tontine/OngletMembres.jsx'
import { formaterMoisAnnee } from '../utils/dates.js'

const ONGLETS = [
  { cle: 'mois', libelle: 'Ce mois' },
  { cle: 'calendrier', libelle: 'Calendrier' },
  { cle: 'membres', libelle: 'Membres' },
]

// E7 — Une tontine, avec ses trois onglets
export default function Tontine() {
  const { id } = useParams()
  // L'onglet est gardé dans l'adresse (?onglet=calendrier) : le bouton « retour » du téléphone
  // et un rechargement de la page gardent le bon onglet.
  const [parametres, setParametres] = useSearchParams()
  const onglet = parametres.get('onglet') ?? 'mois'

  const [donnees, setDonnees] = useState(null) // { detail, suivi }
  const [erreur, setErreur] = useState(null)
  const [aPayer, setAPayer] = useState(null) // la somme en cours de déclaration
  const [message, setMessage] = useState(null)

  // Les deux requêtes partent en même temps (Promise.all) : l'écran s'affiche plus vite
  const charger = useCallback(() => {
    return Promise.all([api(`/tontines/${id}`), api(`/tontines/${id}/suivi`)])
      .then(([detail, suivi]) => setDonnees({ detail, suivi }))
      .catch(setErreur)
  }, [id])

  useEffect(() => {
    charger()
  }, [charger])

  function apresDeclaration(paiement) {
    setAPayer(null)
    setMessage(paiement.confirme_le
      ? 'Paiement enregistré.'
      : 'Paiement déclaré. Il sera compté dès que le destinataire aura confirmé l’avoir reçu.')
    window.dispatchEvent(new Event(EVENEMENT_COMPTEURS))
    charger()
  }

  if (erreur) {
    return (
      <main className="page page--nav">
        <BoutonRetour vers="/" />
        <Alerte type="erreur">{erreur.message}</Alerte>
      </main>
    )
  }
  if (!donnees) return <main className="page page--nav"><p className="texte-petit">Chargement…</p></main>

  const { detail, suivi } = donnees
  const { tontine } = detail
  const tour = suivi.tour
  const nombreTours = detail.tours.filter((t) => t.statut !== 'supprime').length
  const sousTitre = tontine.statut === 'en_attente'
    ? 'En attente des membres'
    : tontine.statut === 'terminee'
      ? 'Cycle terminé'
      : tour?.statut === 'en_cours'
        ? `${formaterMoisAnnee(tour.mois)} · tour ${tour.numero} sur ${nombreTours}`
        : `Démarre en ${formaterMoisAnnee(tontine.date_debut)}`

  return (
    <main className="page page--nav page--onglets">
      <header className="entete entete--tontine">
        <BoutonRetour vers="/" />
        <div className="titres">
          <h1 className="titre-page">{tontine.nom}</h1>
          <p className="sous-titre">{sousTitre}</p>
        </div>
      </header>

      <div className="onglets" role="tablist">
        {ONGLETS.map((o) => (
          <button key={o.cle} type="button" role="tab" aria-selected={onglet === o.cle}
            className={`onglet${onglet === o.cle ? ' onglet--actif' : ''}`}
            onClick={() => setParametres(o.cle === 'mois' ? {} : { onglet: o.cle }, { replace: true })}>
            {o.libelle}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="pile pile--large">
        {message && <Alerte type="succes">{message}</Alerte>}
        {onglet === 'mois' && <OngletCeMois detail={detail} suivi={suivi} onPayer={setAPayer} />}
        {onglet === 'calendrier' && <OngletCalendrier detail={detail} adhesionId={suivi.role.adhesionId} />}
        {onglet === 'membres' && <OngletMembres detail={detail} />}
      </div>

      {aPayer && <DeclarerPaiement aPayer={aPayer} onFermer={() => setAPayer(null)} onDeclare={apresDeclaration} />}
    </main>
  )
}
