import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Alerte } from '../components/Divers.jsx'
import { EVENEMENT_COMPTEURS } from '../components/Navigation.jsx'
import { formaterDateHeure } from '../utils/dates.js'

// Mes notifications (rappels, paiements confirmés, sécurité…)
export default function Notifications() {
  const [notifications, setNotifications] = useState(null)
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    api('/notifications')
      .then(async (reponse) => {
        // On affiche d'abord la liste (les non lues restent en évidence)…
        setNotifications(reponse.notifications)
        // …puis on les marque comme lues, et on met à jour la pastille
        if (reponse.notifications.some((n) => !n.lue)) {
          await api('/notifications/lues', { methode: 'POST' })
          window.dispatchEvent(new Event(EVENEMENT_COMPTEURS))
        }
      })
      .catch(setErreur)
  }, [])

  return (
    <main className="page page--nav">
      <h1 className="titre-page">Notifications</h1>

      {erreur && <Alerte type="erreur">{erreur.message}</Alerte>}
      {!notifications && !erreur && <p className="texte-petit">Chargement…</p>}
      {notifications?.length === 0 && (
        <div className="carte vide">
          <p className="texte-fort">Rien de nouveau</p>
          <p className="texte-petit">Vos rappels et les nouvelles de vos tontines apparaîtront ici.</p>
        </div>
      )}

      <ul className="pile">
        {notifications?.map((n) => (
          <li key={n.id} className={`carte notification${n.lue ? '' : ' notification--nouvelle'}`}>
            <p>{n.message}</p>
            <p className="texte-petit">{formaterDateHeure(n.cree_le)}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
