import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { Alerte } from '../components/Divers.jsx'
import { formaterMontant } from '../utils/format.js'

// E4 — Mes tontines (version de départ : la liste simple.
// Les cartes détaillées, la barre de navigation et les boutons arrivent à l'étape suivante.)
const LIBELLES_STATUT = { en_attente: 'En attente', en_cours: 'En cours', terminee: 'Terminée' }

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
    <main className="page">
      <header className="titres">
        <h1 className="titre-page">Bonjour {utilisateur.prenom}</h1>
        <p className="sous-titre">Vos tontines</p>
      </header>

      <div className="pile">
        {state?.message && <Alerte type="succes">{state.message}</Alerte>}
        {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}
        {!tontines && !erreur && <p className="texte-petit">Chargement…</p>}
        {tontines?.length === 0 && (
          <div className="carte">
            <p className="texte-fort">Aucune tontine pour l’instant</p>
            <p className="texte-petit">Créez votre tontine ou rejoignez-en une avec le lien reçu sur WhatsApp.</p>
          </div>
        )}
        {tontines?.map((t) => (
          <article key={t.id} className="carte">
            <p className="texte-fort">{t.nom}</p>
            <p className="texte-petit">
              {formaterMontant(t.montant_mensuel)} / mois · {t.nombre_inscrits} membres sur {t.nombre_membres}
              {t.je_suis_responsable && ' · vous êtes responsable'}
            </p>
            <p className="texte-petit">{LIBELLES_STATUT[t.statut] ?? t.statut}</p>
          </article>
        ))}
      </div>

      <div className="page__bas">
        <button type="button" className="bouton bouton--secondaire" onClick={deconnecter}>Se déconnecter</button>
      </div>
    </main>
  )
}
