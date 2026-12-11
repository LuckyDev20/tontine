import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth.js'
import { LogoComplet } from '../components/Logo.jsx'
import { ChampMotDePasse, ChampTelephone } from '../components/Champs.jsx'
import { Alerte, BoutonEnvoi } from '../components/Divers.jsx'
import { telephoneComplet } from '../utils/format.js'

// E3 — Connexion
export default function Connexion() {
  const { connecter } = useAuth()
  const { state } = useLocation()

  // "Composant contrôlé" : React garde la valeur de chaque champ dans un état
  const [telephone, setTelephone] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  async function soumettre(evenement) {
    evenement.preventDefault() // sinon le navigateur recharge la page
    setErreur(null)
    setEnvoi(true)
    try {
      await connecter(telephoneComplet(telephone), motDePasse)
      // Pas besoin de naviguer : RoutePublique voit l'utilisateur connecté et redirige
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  return (
    <main className="page">
      <LogoComplet />
      <div className="titres">
        <h1 className="titre-page">Connexion</h1>
        <p className="sous-titre">Heureux de vous revoir !</p>
      </div>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}
        <ChampTelephone valeur={telephone} onChange={setTelephone} erreur={erreur?.parChamp().telephone} />
        <ChampMotDePasse valeur={motDePasse} onChange={setMotDePasse} />
        <Link to="/mot-de-passe-oublie" className="lien lien--droite">Mot de passe oublié ?</Link>
        <BoutonEnvoi envoi={envoi} texteEnvoi="Connexion…">Se connecter</BoutonEnvoi>
      </form>

      <p className="page__bas bas-de-page">
        Pas encore de compte ? <Link to="/inscription" state={state} className="lien">Créer un compte</Link>
      </p>
    </main>
  )
}
