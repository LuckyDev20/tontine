import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth.js'
import { LogoComplet } from '../components/Logo.jsx'
import { ChampMotDePasse, ChampTelephone, ChampTexte } from '../components/Champs.jsx'
import { Alerte, BoutonEnvoi } from '../components/Divers.jsx'
import { telephoneComplet } from '../utils/format.js'

// E2 — Inscription
export default function Inscription() {
  const { inscrire } = useAuth()
  const { state } = useLocation()

  // Un seul état pour tout le formulaire, et une fonction pour modifier un champ
  const [champs, setChamps] = useState({ prenom: '', nom: '', telephone: '', email: '', motDePasse: '' })
  const modifier = (nom) => (valeur) => setChamps((avant) => ({ ...avant, [nom]: valeur }))

  const [conditions, setConditions] = useState(false)
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      await inscrire({
        prenom: champs.prenom,
        nom: champs.nom,
        telephone: telephoneComplet(champs.telephone),
        motDePasse: champs.motDePasse,
        // l'email est facultatif : on ne l'envoie que s'il est rempli
        ...(champs.email.trim() && { email: champs.email.trim() }),
      })
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  const erreurs = erreur?.parChamp() ?? {}
  // Le message général n'apparaît que s'il n'y a pas déjà une erreur sous un champ
  const erreurGenerale = erreur && Object.keys(erreurs).length === 0

  return (
    <main className="page">
      <LogoComplet />
      <div className="titres">
        <h1 className="titre-page">Créer un compte</h1>
        <p className="sous-titre">Il vous faut seulement votre numéro de téléphone.</p>
      </div>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        {erreurGenerale && <Alerte type="erreur">{erreur.message}</Alerte>}
        <div className="grille-2">
          <ChampTexte label="Prénom" autoComplete="given-name" value={champs.prenom}
            onChange={(e) => modifier('prenom')(e.target.value)} erreur={erreurs.prenom} required />
          <ChampTexte label="Nom" autoComplete="family-name" value={champs.nom}
            onChange={(e) => modifier('nom')(e.target.value)} erreur={erreurs.nom} required />
        </div>
        <ChampTelephone valeur={champs.telephone} onChange={modifier('telephone')} erreur={erreurs.telephone}
          aide="Il servira à vous connecter et à recevoir vos rappels." />
        <ChampTexte label="Email (facultatif)" type="email" autoComplete="email" inputMode="email"
          value={champs.email} onChange={(e) => modifier('email')(e.target.value)} erreur={erreurs.email}
          aide="Pratique pour récupérer votre compte si vous oubliez votre mot de passe." />
        <ChampMotDePasse nouveau valeur={champs.motDePasse} onChange={modifier('motDePasse')} erreur={erreurs.motDePasse} />

        <label className="case">
          <input type="checkbox" checked={conditions} onChange={(e) => setConditions(e.target.checked)} />
          <span>J’accepte les conditions d’utilisation et la politique de confidentialité</span>
        </label>

        <BoutonEnvoi variante="action" envoi={envoi || !conditions} texteEnvoi={envoi ? 'Création…' : 'Créer mon compte'}>
          Créer mon compte
        </BoutonEnvoi>
      </form>

      <p className="page__bas bas-de-page">
        Déjà un compte ? <Link to="/connexion" state={state} className="lien">Se connecter</Link>
      </p>
    </main>
  )
}
