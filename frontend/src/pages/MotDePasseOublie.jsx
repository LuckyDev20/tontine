import { Link } from 'react-router'
import { Icone } from '../components/Icone.jsx'
import { BoutonRetour } from '../components/Divers.jsx'

// E17 — Mot de passe oublié : choisir comment récupérer son accès (RG-41, RG-42)
export default function MotDePasseOublie() {
  return (
    <main className="page">
      <div className="titres titres--avec-retour">
        <BoutonRetour />
        <h1 className="titre-page">Mot de passe oublié</h1>
        <p className="sous-titre">Pas de panique : choisissez comment récupérer votre accès.</p>
      </div>

      <div className="pile">
        <Link to="/nouveau-mot-de-passe?via=responsable" className="option">
          <span className="pastille"><Icone nom="personne" taille={22} /></span>
          <span className="option__texte">
            <span className="texte-fort">Demander à mon responsable</span>
            <span className="texte-petit">Il vous donne un code à 6 chiffres, par téléphone ou WhatsApp.</span>
          </span>
          <Icone nom="suivant" />
        </Link>

        <Link to="/mot-de-passe-oublie/email" className="option">
          <span className="pastille"><Icone nom="email" taille={22} /></span>
          <span className="option__texte">
            <span className="texte-fort">Recevoir un code par email</span>
            <span className="texte-petit">Seulement si vous avez donné votre email à l’inscription.</span>
          </span>
          <Icone nom="suivant" />
        </Link>
      </div>

      <div className="page__bas">
        <Link to="/nouveau-mot-de-passe" className="bouton bouton--secondaire">J’ai déjà un code</Link>
      </div>
    </main>
  )
}
