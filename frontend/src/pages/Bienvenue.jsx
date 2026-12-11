import { Link, useLocation } from 'react-router'
import { LogoSymbole } from '../components/Logo.jsx'
import { Icone } from '../components/Icone.jsx'

// E1 — Bienvenue
const ATOUTS = [
  { icone: 'cloche', titre: 'Plus d’oubli', texte: 'Des rappels avant chaque date limite' },
  { icone: 'balance', titre: 'Plus de disputes', texte: 'Chaque paiement est noté, avec sa preuve' },
  { icone: 'bouclier', titre: 'La ponctualité récompensée', texte: 'Les pénalités des retardataires vont aux membres à l’heure' },
]

export default function Bienvenue() {
  // On transmet "depuis" aux écrans suivants pour revenir au bon endroit après connexion
  const { state } = useLocation()

  return (
    <main className="page">
      <div className="bienvenue__haut">
        <LogoSymbole taille={96} />
        <h1 className="bienvenue__nom">
          <span className="logo-texte__e">E-</span>Tontine
        </h1>
        <p className="bienvenue__slogan">La tontine simple, juste et solidaire</p>
      </div>

      <ul className="atouts">
        {ATOUTS.map((atout) => (
          <li key={atout.titre} className="atout">
            <span className="pastille"><Icone nom={atout.icone} taille={22} /></span>
            <div>
              <p className="texte-fort">{atout.titre}</p>
              <p className="texte-petit">{atout.texte}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="page__bas pile">
        <Link to="/inscription" state={state} className="bouton bouton--action">Créer un compte</Link>
        <Link to="/connexion" state={state} className="bouton bouton--secondaire">J’ai déjà un compte</Link>
      </div>
    </main>
  )
}
