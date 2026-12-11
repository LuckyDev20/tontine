import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { Alerte } from '../components/Divers.jsx'
import { CarteTontine } from '../components/CarteTontine.jsx'

// E4 — Mes tontines
export default function Accueil() {
  const { utilisateur, deconnecter } = useAuth()
  const { state } = useLocation()
  const [tontines, setTontines] = useState(null) // null = pas encore chargé
  const [erreur, setErreur] = useState(null)

  // Charger mes tontines à l'affichage de l'écran
  useEffect(() => {
    api('/tontines')
      .then((reponse) => setTontines(reponse.tontines))
      .catch(setErreur)
  }, [])

  return (
    <main className="page page--nav">
      <header className="entete-accueil">
        <div className="titres">
          <h1 className="titre-page">Bonjour {utilisateur.prenom}</h1>
          <p className="sous-titre">Vos tontines</p>
        </div>
        <button type="button" className="lien lien--discret" onClick={deconnecter}>Se déconnecter</button>
      </header>

      <div className="grille-2">
        <Link to="/rejoindre" className="bouton bouton--secondaire">Rejoindre</Link>
        <Link to="/creer" className="bouton bouton--principal">Créer</Link>
      </div>

      <div className="pile pile--large">
        {state?.message && <Alerte type="succes">{state.message}</Alerte>}
        {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}
        {!tontines && !erreur && <p className="texte-petit">Chargement…</p>}
        {tontines?.length === 0 && (
          <div className="carte vide">
            <p className="texte-fort">Aucune tontine pour l’instant</p>
            <p className="texte-petit">
              Créez votre tontine et invitez vos proches, ou rejoignez-en une avec le lien reçu sur WhatsApp.
            </p>
          </div>
        )}
        {tontines?.map((tontine) => <CarteTontine key={tontine.id} tontine={tontine} />)}
      </div>
    </main>
  )
}
