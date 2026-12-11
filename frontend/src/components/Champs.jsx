import { useId, useState } from 'react'
import { Icone } from './Icone.jsx'
import { formaterCode, formaterTelephone } from '../utils/format.js'

// Un champ = une étiquette + une zone de saisie + une aide ou une erreur en dessous.
// useId() fabrique un identifiant unique pour relier l'étiquette (htmlFor) à la saisie :
// toucher l'étiquette place le curseur dans le champ, et les lecteurs d'écran annoncent le bon nom.
function Champ({ label, aide, erreur, enfants }) {
  const id = useId()
  const idMessage = `${id}-message`
  return (
    <div className="champ">
      <label className="champ__label" htmlFor={id}>{label}</label>
      {enfants({ id, invalide: Boolean(erreur), decritPar: erreur || aide ? idMessage : undefined })}
      {erreur ? (
        <p className="champ__erreur" id={idMessage}>{erreur}</p>
      ) : aide ? (
        <p className="champ__aide" id={idMessage}>{aide}</p>
      ) : null}
    </div>
  )
}

export function ChampTexte({ label, aide, erreur, ...saisie }) {
  return (
    <Champ label={label} aide={aide} erreur={erreur} enfants={({ id, invalide, decritPar }) => (
      <div className={`saisie${invalide ? ' saisie--invalide' : ''}`}>
        <input id={id} aria-invalid={invalide} aria-describedby={decritPar} {...saisie} />
      </div>
    )} />
  )
}

// Numéro burkinabè : l'indicatif +226 est affiché, l'utilisateur tape ses 8 chiffres
export function ChampTelephone({ label = 'Numéro de téléphone', aide, erreur, valeur, onChange }) {
  return (
    <Champ label={label} aide={aide} erreur={erreur} enfants={({ id, invalide, decritPar }) => (
      <div className={`saisie${invalide ? ' saisie--invalide' : ''}`}>
        <span className="saisie__indicatif">+226</span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="70 12 34 56"
          value={valeur}
          onChange={(e) => onChange(formaterTelephone(e.target.value))}
          aria-invalid={invalide}
          aria-describedby={decritPar}
          required
        />
      </div>
    )} />
  )
}

// Mot de passe avec le bouton « œil » pour l'afficher ou le masquer
export function ChampMotDePasse({ label = 'Mot de passe', aide, erreur, valeur, onChange, nouveau = false }) {
  const [visible, setVisible] = useState(false)
  return (
    <Champ label={label} aide={aide} erreur={erreur} enfants={({ id, invalide, decritPar }) => (
      <div className={`saisie${invalide ? ' saisie--invalide' : ''}`}>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          // aide le gestionnaire de mots de passe du téléphone à proposer ou retenir le bon mot de passe
          autoComplete={nouveau ? 'new-password' : 'current-password'}
          placeholder={nouveau ? 'Au moins 8 caractères' : ''}
          minLength={nouveau ? 8 : undefined}
          maxLength={72}
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalide}
          aria-describedby={decritPar}
          required
        />
        <button
          type="button"
          className="saisie__bouton"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        >
          <Icone nom={visible ? 'oeilBarre' : 'oeil'} />
        </button>
      </div>
    )} />
  )
}

// Code à 6 chiffres, affiché « 482 913 »
export function ChampCode({ label = 'Code à 6 chiffres', erreur, valeur, onChange }) {
  return (
    <Champ label={label} erreur={erreur} enfants={({ id, invalide, decritPar }) => (
      <div className={`saisie saisie--code${invalide ? ' saisie--invalide' : ''}`}>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000 000"
          value={valeur}
          onChange={(e) => onChange(formaterCode(e.target.value))}
          aria-invalid={invalide}
          aria-describedby={decritPar}
          required
        />
      </div>
    )} />
  )
}
