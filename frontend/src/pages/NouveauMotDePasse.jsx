import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { ChampCode, ChampMotDePasse, ChampTelephone } from '../components/Champs.jsx'
import { Alerte, BoutonEnvoi, BoutonRetour } from '../components/Divers.jsx'
import { Icone } from '../components/Icone.jsx'
import { telephoneComplet } from '../utils/format.js'

// E18 — Saisir le code reçu et choisir un nouveau mot de passe (RG-41 à RG-45)
export default function NouveauMotDePasse() {
  const { ouvrirSession } = useAuth()
  const naviguer = useNavigate()
  const { state } = useLocation()
  const [parametres] = useSearchParams()
  const viaResponsable = parametres.get('via') === 'responsable'

  const [telephone, setTelephone] = useState(state?.telephone ?? '')
  const [code, setCode] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      const reponse = await api('/auth/reinitialisation/valider', {
        methode: 'POST',
        corps: { telephone: telephoneComplet(telephone), code: code.replace(/\s/g, ''), nouveauMotDePasse: motDePasse },
      })
      // Le serveur renvoie un nouveau jeton : l'utilisateur est directement connecté
      ouvrirSession(reponse)
      naviguer('/', { replace: true, state: { message: 'Votre mot de passe a été changé.' } })
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  const erreurs = erreur?.parChamp() ?? {}

  return (
    <main className="page">
      <div className="titres titres--avec-retour">
        <BoutonRetour />
        <h1 className="titre-page">Nouveau mot de passe</h1>
        <p className="sous-titre">Saisissez le code reçu, puis choisissez un nouveau mot de passe.</p>
      </div>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        {state?.message && <Alerte type="info" icone="email">{state.message}</Alerte>}
        {viaResponsable && (
          <Alerte type="info" icone="personne">
            Appelez votre responsable : il génère le code depuis la liste des membres de la tontine.
          </Alerte>
        )}
        {erreur && Object.keys(erreurs).length === 0 && <Alerte type="erreur">{erreur.message}</Alerte>}

        <ChampTelephone valeur={telephone} onChange={setTelephone} erreur={erreurs.telephone} />
        <ChampCode valeur={code} onChange={setCode} erreur={erreurs.code} />
        <p className="indication"><Icone nom="horloge" taille={16} /> Le code est valable 15 minutes.</p>
        <ChampMotDePasse nouveau label="Nouveau mot de passe" valeur={motDePasse} onChange={setMotDePasse}
          erreur={erreurs.nouveauMotDePasse} />

        <Alerte type="attention" icone="cadenas">
          Par sécurité, vous ne pourrez pas confirmer de paiement, céder votre tour ni quitter une tontine pendant 24 heures.
        </Alerte>

        <div className="page__bas">
          <BoutonEnvoi envoi={envoi} texteEnvoi="Enregistrement…">Changer mon mot de passe</BoutonEnvoi>
        </div>
      </form>
    </main>
  )
}
