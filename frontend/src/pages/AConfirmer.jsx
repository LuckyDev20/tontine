import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Alerte } from '../components/Divers.jsx'
import { EVENEMENT_COMPTEURS } from '../components/Navigation.jsx'
import { formaterMontant } from '../utils/format.js'
import { formaterDateHeure } from '../utils/dates.js'
import { LIBELLES_MOYEN, LIBELLES_OBJET } from '../utils/statut.js'

// Les paiements déclarés que je dois confirmer (j'ai reçu l'argent) ou refuser (je ne l'ai pas reçu)
export default function AConfirmer() {
  const [paiements, setPaiements] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    api('/paiements/a-confirmer')
      .then((reponse) => setPaiements(reponse.paiements))
      .catch(setErreur)
  }, [])

  // Quand un paiement est traité, on le retire de la liste
  function traite(paiement, texte) {
    setPaiements((liste) => liste.filter((p) => p.id !== paiement.id))
    setMessage(texte)
    window.dispatchEvent(new Event(EVENEMENT_COMPTEURS))
  }

  return (
    <main className="page page--nav">
      <div className="titres">
        <h1 className="titre-page">À confirmer</h1>
        <p className="sous-titre">Vérifiez sur votre téléphone que l’argent est bien arrivé avant de confirmer.</p>
      </div>

      {message && <Alerte type="succes">{message}</Alerte>}
      {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}
      {!paiements && !erreur && <p className="texte-petit">Chargement…</p>}
      {paiements?.length === 0 && (
        <div className="carte vide">
          <p className="texte-fort">Aucun paiement à confirmer</p>
          <p className="texte-petit">Quand un membre déclare vous avoir payé, il apparaît ici.</p>
        </div>
      )}

      <ul className="pile pile--large">
        {paiements?.map((p) => <PaiementAConfirmer key={p.id} paiement={p} onTraite={traite} />)}
      </ul>
    </main>
  )
}

function PaiementAConfirmer({ paiement: p, onTraite }) {
  const [refus, setRefus] = useState(false) // affiche le champ « motif »
  const [motif, setMotif] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const nom = `${p.payeur_prenom} ${p.payeur_nom}`

  async function agir(action) {
    setErreur(null)
    setEnvoi(true)
    try {
      await api(`/paiements/${p.id}/${action}`, {
        methode: 'POST',
        corps: action === 'rejeter' ? { motif } : undefined,
      })
      onTraite(p, action === 'confirmer'
        ? `Paiement de ${nom} confirmé.`
        : `Paiement de ${nom} refusé : il est prévenu.`)
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  return (
    <li className="carte paiement">
      <div className="carte__haut">
        <p className="texte-fort">{nom}</p>
        <p className="paiement__montant">{formaterMontant(p.montant)}</p>
      </div>
      <p className="texte-petit">
        {LIBELLES_OBJET[p.objet] ?? p.objet} · {p.tontine_nom}
      </p>
      <p className="texte-petit">
        {LIBELLES_MOYEN[p.moyen] ?? p.moyen}
        {p.reference_transaction && <> · réf. <strong className="reference">{p.reference_transaction}</strong></>}
        {' '}· déclaré le {formaterDateHeure(p.declare_le)}
      </p>

      {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}

      {refus ? (
        <div className="pile">
          <label className="champ">
            <span className="champ__label">Pourquoi refusez-vous ce paiement ?</span>
            <textarea className="zone-texte" rows={2} maxLength={300} value={motif}
              placeholder="Ex. : je n’ai rien reçu sur mon Orange Money" onChange={(e) => setMotif(e.target.value)} />
          </label>
          <div className="grille-2">
            <button type="button" className="bouton bouton--secondaire" onClick={() => setRefus(false)} disabled={envoi}>
              Annuler
            </button>
            <button type="button" className="bouton bouton--danger" onClick={() => agir('rejeter')}
              disabled={envoi || motif.trim().length < 3}>
              Refuser
            </button>
          </div>
        </div>
      ) : (
        <div className="grille-2">
          <button type="button" className="bouton bouton--secondaire" onClick={() => setRefus(true)} disabled={envoi}>
            Pas reçu
          </button>
          <button type="button" className="bouton bouton--principal" onClick={() => agir('confirmer')} disabled={envoi}>
            {envoi ? '…' : 'J’ai reçu'}
          </button>
        </div>
      )}
    </li>
  )
}
