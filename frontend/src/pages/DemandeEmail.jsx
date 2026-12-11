import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api/client.js'
import { ChampTelephone } from '../components/Champs.jsx'
import { Alerte, BoutonEnvoi, BoutonRetour } from '../components/Divers.jsx'
import { telephoneComplet } from '../utils/format.js'

// Demander un code par email (RG-42)
export default function DemandeEmail() {
  const naviguer = useNavigate()
  const [telephone, setTelephone] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      const { message } = await api('/auth/reinitialisation/email', {
        methode: 'POST',
        corps: { telephone: telephoneComplet(telephone) },
      })
      // On passe à la saisie du code, avec le numéro déjà rempli.
      // Le message est toujours le même, que le compte existe ou non : on ne révèle rien.
      naviguer('/nouveau-mot-de-passe', { state: { telephone, message } })
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  return (
    <main className="page">
      <div className="titres titres--avec-retour">
        <BoutonRetour />
        <h1 className="titre-page">Recevoir un code par email</h1>
        <p className="sous-titre">Indiquez votre numéro : nous enverrons un code à l’email de votre compte.</p>
      </div>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}
        <ChampTelephone valeur={telephone} onChange={setTelephone} erreur={erreur?.parChamp().telephone} />
        <BoutonEnvoi envoi={envoi} texteEnvoi="Envoi…">Envoyer le code</BoutonEnvoi>
      </form>
    </main>
  )
}
