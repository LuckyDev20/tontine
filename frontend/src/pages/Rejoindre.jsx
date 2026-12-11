import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ChampTexte } from '../components/Champs.jsx'
import { BoutonEnvoi, BoutonRetour } from '../components/Divers.jsx'
import { extraireCode } from '../utils/format.js'

// Rejoindre : coller le lien reçu ou taper le code à 8 caractères
export default function Rejoindre() {
  const naviguer = useNavigate()
  const [saisie, setSaisie] = useState('')
  const [erreur, setErreur] = useState(null)

  function soumettre(evenement) {
    evenement.preventDefault()
    const code = extraireCode(saisie)
    if (!code) {
      setErreur('Collez le lien reçu, ou tapez le code à 8 lettres et chiffres.')
      return
    }
    naviguer(`/rejoindre/${code}`)
  }

  return (
    <main className="page">
      <header className="entete">
        <BoutonRetour vers="/" />
        <h1 className="titre-page">Rejoindre une tontine</h1>
      </header>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        <ChampTexte label="Lien ou code d’invitation" placeholder="Ex. : K7MPQ2XA" autoCapitalize="characters"
          autoComplete="off" value={saisie} onChange={(e) => setSaisie(e.target.value)} erreur={erreur}
          aide="Le responsable vous l’a envoyé sur WhatsApp. Si vous avez ouvert le lien, vous êtes déjà au bon endroit." />
        <BoutonEnvoi>Voir la tontine</BoutonEnvoi>
      </form>
    </main>
  )
}
