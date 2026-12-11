import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import { ChampTexte } from '../components/Champs.jsx'
import { Alerte, BoutonEnvoi, BoutonRetour } from '../components/Divers.jsx'
import { Icone } from '../components/Icone.jsx'
import { formaterMontant } from '../utils/format.js'
import { formaterMoisAnnee, moisProchain } from '../utils/dates.js'

const COMMISSION_GARANTIE = 0.03 // RG-27 : 3 % de la cagnotte

// "25000" → "25 000" pendant la saisie
const avecEspaces = (chiffres) => (chiffres ? new Intl.NumberFormat('fr-FR').format(Number(chiffres)) : '')

// Créer une tontine (RG-01 à RG-06, RG-26, RG-31)
export default function CreerTontine() {
  const { droits } = useAuth()
  const garantieAutorisee = droits?.tontine_garantie === true

  const [champs, setChamps] = useState({ nom: '', montant: '', membres: '', mois: moisProchain(), type: 'simple' })
  const modifier = (nom, valeur) => setChamps((avant) => ({ ...avant, [nom]: valeur }))
  const [participe, setParticipe] = useState(true)
  const [engagement, setEngagement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const [tontineCreee, setTontineCreee] = useState(null)

  // Aperçu calculé pendant la saisie
  const montant = Number(champs.montant) || 0
  const membres = Number(champs.membres) || 0
  const cagnotte = montant * membres
  const recu = champs.type === 'garantie' ? cagnotte - Math.round(cagnotte * COMMISSION_GARANTIE) : cagnotte

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      const { tontine } = await api('/tontines', {
        methode: 'POST',
        corps: {
          nom: champs.nom,
          montantMensuel: montant,
          nombreMembres: membres,
          moisDebut: champs.mois,
          type: champs.type,
          responsableParticipe: participe,
          accepterEngagement: participe ? engagement : undefined,
        },
      })
      setTontineCreee(tontine)
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  if (tontineCreee) return <TontineCreee tontine={tontineCreee} />

  const erreurs = erreur?.parChamp() ?? {}

  return (
    <main className="page">
      <header className="entete">
        <BoutonRetour vers="/" />
        <h1 className="titre-page">Créer une tontine</h1>
      </header>

      <form className="formulaire" onSubmit={soumettre} noValidate>
        {erreur && Object.keys(erreurs).length === 0 && <Alerte type="erreur">{erreur.message}</Alerte>}

        <ChampTexte label="Nom de la tontine" placeholder="Ex. : Tontine du marché" maxLength={100}
          value={champs.nom} onChange={(e) => modifier('nom', e.target.value)} erreur={erreurs.nom} required />

        <div className="grille-2">
          <ChampTexte label="Montant par mois (F)" inputMode="numeric" placeholder="10 000"
            value={avecEspaces(champs.montant)}
            onChange={(e) => modifier('montant', e.target.value.replace(/\D/g, '').slice(0, 8))}
            erreur={erreurs.montantMensuel} required />
          <ChampTexte label="Nombre de membres" inputMode="numeric" placeholder="10"
            value={champs.membres}
            onChange={(e) => modifier('membres', e.target.value.replace(/\D/g, '').slice(0, 3))}
            erreur={erreurs.nombreMembres} required />
        </div>

        <ChampTexte label="Premier mois" type="month" min={moisProchain()}
          value={champs.mois} onChange={(e) => modifier('mois', e.target.value)} erreur={erreurs.moisDebut}
          aide="Les cotisations sont à payer avant le 10 de chaque mois." required />

        {/* Type de tontine : deux cartes à choisir (boutons radio) */}
        <fieldset className="choix">
          <legend className="champ__label">Type de tontine</legend>
          <label className={`choix__option${champs.type === 'simple' ? ' choix__option--actif' : ''}`}>
            <input type="radio" name="type" value="simple" checked={champs.type === 'simple'}
              onChange={() => modifier('type', 'simple')} />
            <span>
              <span className="texte-fort">Simple</span>
              <span className="texte-petit">Sans commission. En cas d’impayé, le membre reste redevable.</span>
            </span>
          </label>
          <label className={`choix__option${champs.type === 'garantie' ? ' choix__option--actif' : ''}${garantieAutorisee ? '' : ' choix__option--desactive'}`}>
            <input type="radio" name="type" value="garantie" checked={champs.type === 'garantie'}
              disabled={!garantieAutorisee} onChange={() => modifier('type', 'garantie')} />
            <span>
              <span className="texte-fort">Garantie</span>
              <span className="texte-petit">Vous remboursez les impayés. Commission de 3 % de la cagnotte.</span>
              {!garantieAutorisee && droits?.raisons_refus_garantie?.length > 0 && (
                <span className="texte-petit texte-petit--attention">
                  Pas encore disponible : {droits.raisons_refus_garantie.join(' ')}
                </span>
              )}
            </span>
          </label>
        </fieldset>

        {cagnotte > 0 && (
          <Alerte type="info" icone="info">
            Chaque mois, un membre reçoit <strong>{formaterMontant(recu)}</strong>
            {champs.type === 'garantie' && ` (après la commission de ${formaterMontant(cagnotte - recu)})`}.
            Le cycle dure {membres} mois, à partir de {formaterMoisAnnee(`${champs.mois}-01`)}.
          </Alerte>
        )}

        <label className="case">
          <input type="checkbox" checked={participe} onChange={(e) => setParticipe(e.target.checked)} />
          <span>Je participe aussi : je cotise et je reçois la cagnotte à mon tour (en premier).</span>
        </label>

        {participe && (
          <div className="engagement">
            <p className="engagement__titre">Votre engagement de membre</p>
            <ul>
              <li>Payer avant le 10 de chaque mois</li>
              <li>Pénalité de 5 % en cas de retard</li>
              {montant > 0 && <li>Caution de {formaterMontant(montant)} au départ</li>}
            </ul>
            <label className="case">
              <input type="checkbox" checked={engagement} onChange={(e) => setEngagement(e.target.checked)} />
              <span>J’ai lu et j’accepte l’engagement</span>
            </label>
            {erreurs.accepterEngagement && <p className="champ__erreur">{erreurs.accepterEngagement}</p>}
          </div>
        )}

        <div className="page__bas">
          <BoutonEnvoi envoi={envoi || (participe && !engagement)} texteEnvoi={envoi ? 'Création…' : 'Créer la tontine'}>
            Créer la tontine
          </BoutonEnvoi>
        </div>
      </form>
    </main>
  )
}

// Écran affiché juste après la création : partager le lien d'invitation
function TontineCreee({ tontine }) {
  const [copie, setCopie] = useState(false)
  const message = `Rejoins ma tontine « ${tontine.nom} » sur E-Tontine : ${tontine.lien_invitation}`

  async function copier() {
    try {
      await navigator.clipboard.writeText(tontine.lien_invitation)
      setCopie(true)
    } catch {
      setCopie(false) // presse-papiers refusé : l'utilisateur peut sélectionner le lien à la main
    }
  }

  return (
    <main className="page">
      <div className="succes">
        <span className="succes__icone"><Icone nom="valide" taille={32} /></span>
        <h1 className="titre-page">Tontine créée !</h1>
        <p className="sous-titre">Invitez vos membres : elle démarrera quand ils seront {tontine.nombre_membres}.</p>
      </div>

      <div className="carte">
        <p className="champ__label">Lien d’invitation</p>
        <p className="lien-invitation">{tontine.lien_invitation}</p>
        <p className="texte-petit">Code : <strong>{tontine.code_invitation}</strong></p>
      </div>

      <div className="pile">
        <a className="bouton bouton--whatsapp" href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank" rel="noreferrer">
          Partager sur WhatsApp
        </a>
        <button type="button" className="bouton bouton--secondaire" onClick={copier}>
          {copie ? 'Lien copié ✓' : 'Copier le lien'}
        </button>
      </div>

      <div className="page__bas">
        <Link to="/" className="bouton bouton--principal">Voir mes tontines</Link>
      </div>
    </main>
  )
}
