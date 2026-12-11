import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api } from '../api/client.js'
import { Alerte, BoutonRetour } from '../components/Divers.jsx'
import { Icone } from '../components/Icone.jsx'
import { formaterCode, lienWhatsApp } from '../utils/format.js'

// E19 — Le responsable génère un code pour un membre qui a oublié son mot de passe (RG-41)
export default function CodeMembre() {
  const { id, adhesionId } = useParams()
  const { state } = useLocation()
  // Le nom du membre arrive avec la navigation ; si la page est rechargée, on le redemande
  const [membre, setMembre] = useState(state?.membre ?? null)
  const [tontineNom, setTontineNom] = useState(state?.tontineNom ?? '')
  const [resultat, setResultat] = useState(null) // { code, expireLe }
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    if (membre) return
    api(`/tontines/${id}`)
      .then((detail) => {
        setTontineNom(detail.tontine.nom)
        setMembre(detail.membres.find((m) => String(m.id) === adhesionId) ?? null)
      })
      .catch(setErreur)
  }, [id, adhesionId, membre])

  // Le code n'est créé qu'au clic : chaque code compte dans la limite de 3 par heure (RG-43)
  async function generer() {
    setErreur(null)
    setEnvoi(true)
    try {
      setResultat(await api('/auth/reinitialisation/responsable', {
        methode: 'POST',
        corps: { tontineId: Number(id), adhesionId: Number(adhesionId) },
      }))
    } catch (e) {
      setErreur(e)
    } finally {
      setEnvoi(false)
    }
  }

  const prenom = membre?.prenom ?? 'le membre'
  const code = resultat ? formaterCode(resultat.code) : null

  return (
    <main className="page">
      <div className="titres titres--avec-retour">
        <BoutonRetour />
        <h1 className="titre-page">Réinitialiser l’accès</h1>
        <p className="sous-titre">Pour {membre ? `${membre.prenom} ${membre.nom}` : '…'}{tontineNom && ` · ${tontineNom}`}</p>
      </div>

      {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}

      {code ? (
        <div className="carte code-affiche">
          <p className="champ__label">Code à transmettre à {prenom}</p>
          <p className="code-affiche__code">{code}</p>
          <p className="indication"><Icone nom="horloge" taille={16} /> Valable 15 minutes</p>
        </div>
      ) : (
        <p className="texte-petit texte-petit--fonce">
          {prenom} a oublié son mot de passe ? Générez un code à 6 chiffres et donnez-le-lui :
          il le saisira dans « Mot de passe oublié » pour choisir un nouveau mot de passe.
        </p>
      )}

      <ul className="regles">
        <li>Transmettez-le uniquement à {prenom}, de vive voix ou par WhatsApp.</li>
        <li>Vous ne voyez jamais son mot de passe.</li>
        <li>{prenom} sera prévenu, et l’opération est inscrite au journal de la tontine.</li>
      </ul>

      <div className="page__bas pile">
        {code ? (
          <>
            {membre?.telephone && (
              <a className="bouton bouton--whatsapp" target="_blank" rel="noreferrer"
                href={lienWhatsApp(membre.telephone, `Ton code E-Tontine pour changer de mot de passe : ${code} (valable 15 minutes). Ouvre l’appli, « Mot de passe oublié » puis « J’ai déjà un code ».`)}>
                Envoyer par WhatsApp
              </a>
            )}
            <Link to={`/tontines/${id}?onglet=membres`} className="bouton bouton--secondaire">Terminé</Link>
          </>
        ) : (
          <button type="button" className="bouton bouton--action" onClick={generer} disabled={envoi || !membre}>
            {envoi ? 'Génération…' : 'Générer le code'}
          </button>
        )}
      </div>
    </main>
  )
}
