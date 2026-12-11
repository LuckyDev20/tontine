import { useState } from 'react'
import { Link } from 'react-router'
import { Icone } from '../Icone.jsx'
import { afficherTelephone } from '../../utils/format.js'

// Onglet « Membres ».
// Le responsable voit les numéros (RG-24b), partage le lien d'invitation,
// et peut donner un code à un membre qui a oublié son mot de passe (RG-41).
export function OngletMembres({ detail }) {
  const { tontine, membres, mon_role: role } = detail
  const gestionnaire = role.responsable || role.suppleant
  const actifs = membres.filter((m) => m.statut !== 'parti')

  return (
    <div className="pile pile--large">
      {role.responsable && tontine.statut === 'en_attente' && tontine.lien_invitation && (
        <Invitation tontine={tontine} />
      )}

      <p className="texte-petit">{actifs.length} membre{actifs.length > 1 ? 's' : ''} sur {tontine.nombre_membres}, dans l’ordre d’inscription</p>

      <ul className="pile">
        {membres.map((m) => (
          <li key={m.id} className={`carte membre${m.statut === 'parti' ? ' membre--parti' : ''}`}>
            <span className="calendrier__numero">{m.ordre_inscription}</span>
            <div className="membre__texte">
              <p className="texte-fort">
                {m.prenom} {m.nom}
                {m.statut !== 'actif' && <span className={`etat etat--${m.statut}`}>{m.statut === 'parti' ? 'Parti' : 'Suspendu'}</span>}
              </p>
              {m.telephone && (
                <a className="texte-petit lien-discret" href={`tel:${m.telephone}`}>{afficherTelephone(m.telephone)}</a>
              )}
            </div>
            {gestionnaire && m.statut !== 'parti' && (
              <Link to={`/tontines/${tontine.id}/membres/${m.id}/code`} state={{ membre: m, tontineNom: tontine.nom }}
                className="bouton-icone" aria-label={`Réinitialiser l’accès de ${m.prenom}`} title="Mot de passe oublié">
                <Icone nom="cle" />
              </Link>
            )}
          </li>
        ))}
      </ul>

      {gestionnaire && (
        <p className="texte-petit">
          <Icone nom="cle" taille={14} /> : donner un code à un membre qui a oublié son mot de passe.
        </p>
      )}
    </div>
  )
}

function Invitation({ tontine }) {
  const [copie, setCopie] = useState(false)
  const message = `Rejoins ma tontine « ${tontine.nom} » sur E-Tontine : ${tontine.lien_invitation}`
  return (
    <section className="carte carte--tontine">
      <p className="texte-fort">Inviter des membres</p>
      <p className="lien-invitation">{tontine.lien_invitation}</p>
      <div className="grille-2">
        <a className="bouton bouton--whatsapp" target="_blank" rel="noreferrer"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}>WhatsApp</a>
        <button type="button" className="bouton bouton--secondaire" onClick={() =>
          navigator.clipboard.writeText(tontine.lien_invitation).then(() => setCopie(true), () => {})}>
          {copie ? 'Copié ✓' : 'Copier'}
        </button>
      </div>
    </section>
  )
}
