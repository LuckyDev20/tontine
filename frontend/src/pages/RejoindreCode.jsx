import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../api/client.js'
import { Alerte, BoutonRetour } from '../components/Divers.jsx'
import { formaterMontant } from '../utils/format.js'
import { formaterMoisAnnee } from '../utils/dates.js'

// E5 — Rejoindre : l'aperçu de la tontine, l'engagement, puis la confirmation (RG-37)
// C'est l'écran ouvert par le lien WhatsApp /rejoindre/CODE
export default function RejoindreCode() {
  const { code } = useParams()
  const naviguer = useNavigate()
  const [tontine, setTontine] = useState(null)
  const [erreurChargement, setErreurChargement] = useState(null)
  const [accepte, setAccepte] = useState(false)
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    api(`/tontines/invitation/${encodeURIComponent(code)}`)
      .then((reponse) => setTontine(reponse.tontine)) // l'API renvoie { tontine: {...} }
      .catch(setErreurChargement)
  }, [code])

  async function rejoindre() {
    setErreur(null)
    setEnvoi(true)
    try {
      const { tontineDemarree } = await api('/tontines/rejoindre', {
        methode: 'POST',
        corps: { code, accepterEngagement: true },
      })
      naviguer('/', {
        replace: true,
        state: {
          message: tontineDemarree
            ? `Bienvenue dans « ${tontine.nom} » ! Vous êtes le dernier membre : la tontine démarre.`
            : `Bienvenue dans « ${tontine.nom} » ! Elle démarrera quand tous les membres seront inscrits.`,
        },
      })
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  const entete = (
    <header className="entete">
      <BoutonRetour vers="/" />
      <h1 className="titre-page">Rejoindre une tontine</h1>
    </header>
  )

  if (erreurChargement) {
    return (
      <main className="page">
        {entete}
        <Alerte type="erreur">{erreurChargement.message}</Alerte>
      </main>
    )
  }
  if (!tontine) return <main className="page">{entete}<p className="texte-petit">Chargement…</p></main>

  const commission = tontine.type === 'garantie' ? tontine.taux_commission / 10000 : 0
  const cagnotte = tontine.montant_mensuel * tontine.nombre_membres
  const recu = cagnotte - Math.round(cagnotte * commission)
  const fermee = tontine.statut !== 'en_attente' || tontine.places_restantes <= 0

  return (
    <main className="page">
      {entete}

      <section className="carte apercu">
        <h2 className="carte__titre">{tontine.nom}</h2>
        <p className="texte-petit">Organisée par {tontine.responsable_prenom} {tontine.responsable_nom}</p>
        <dl className="lignes">
          <div><dt>Cotisation</dt><dd>{formaterMontant(tontine.montant_mensuel)} / mois</dd></div>
          <div><dt>Membres</dt><dd>{tontine.nombre_membres} ({tontine.places_restantes} place{tontine.places_restantes > 1 ? 's' : ''} restante{tontine.places_restantes > 1 ? 's' : ''})</dd></div>
          <div><dt>Début</dt><dd>{formaterMoisAnnee(tontine.date_debut)}</dd></div>
          <div><dt>Vous recevez</dt><dd>{formaterMontant(recu)}, une fois</dd></div>
        </dl>
        {tontine.type === 'garantie' && (
          <div className="encadre encadre--info">
            <p className="encadre__titre">Tontine garantie</p>
            <p className="encadre__texte">
              Le responsable rembourse en cas d’impayé. Commission : {commission * 100} % de la cagnotte.
            </p>
          </div>
        )}
      </section>

      {fermee ? (
        <Alerte type="attention">
          {tontine.statut !== 'en_attente' ? 'Cette tontine a déjà démarré.' : 'Cette tontine est complète.'}
          {' '}Demandez au responsable s’il en prépare une autre.
        </Alerte>
      ) : (
        <>
          <section className="engagement">
            <p className="engagement__titre">Votre engagement</p>
            <ul>
              <li>Payer avant le {tontine.jour_limite} de chaque mois</li>
              <li>Pénalité de 5 % en cas de retard</li>
              <li>Caution de {formaterMontant(tontine.montant_mensuel)} à verser au départ</li>
              <li>Ordre de passage : ordre d’inscription</li>
            </ul>
          </section>

          <label className="case case--grande">
            <input type="checkbox" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} />
            <span>J’ai lu et j’accepte l’engagement</span>
          </label>

          {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}

          <button type="button" className="bouton bouton--action" onClick={rejoindre} disabled={!accepte || envoi}>
            {envoi ? 'Inscription…' : 'Rejoindre la tontine'}
          </button>
        </>
      )}
    </main>
  )
}
