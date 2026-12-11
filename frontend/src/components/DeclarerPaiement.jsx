import { useEffect, useId, useState } from 'react'
import { api } from '../api/client.js'
import { Alerte, BoutonEnvoi } from './Divers.jsx'
import { Icone } from './Icone.jsx'
import { afficherTelephone, formaterMontant } from '../utils/format.js'

// Fenêtre « J'ai payé » : déclarer un paiement fait sur Orange Money (section 5 du cahier des charges).
// L'application ne touche jamais l'argent : on recopie la référence du SMS reçu,
// puis le destinataire confirme qu'il a bien reçu la somme.
//
// a_payer = { objet, objetId, montant, titre, destinataire: { prenom, nom, telephone }, pourMoi }
export function DeclarerPaiement({ aPayer, onFermer, onDeclare }) {
  const idTitre = useId()
  // pourMoi : je me paie moi-même (ma part du mois où je reçois) → pas de transfert, donc pas de référence
  const [moyen, setMoyen] = useState(aPayer.pourMoi ? 'especes' : 'orange_money')
  const [reference, setReference] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const mobile = moyen === 'orange_money' || moyen === 'moov_money'
  const d = aPayer.destinataire

  // Touche Échap pour fermer, comme une vraie fenêtre
  useEffect(() => {
    const surTouche = (e) => e.key === 'Escape' && onFermer()
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [onFermer])

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      const { paiement } = await api('/paiements', {
        methode: 'POST',
        corps: {
          objet: aPayer.objet,
          objetId: aPayer.objetId,
          moyen,
          ...(mobile && { reference: reference.trim() }),
        },
      })
      onDeclare(paiement)
    } catch (e) {
      setErreur(e)
      setEnvoi(false)
    }
  }

  const erreurs = erreur?.parChamp() ?? {}

  return (
    // Le fond sombre : un clic dessus ferme la fenêtre
    <div className="fond-modal" onClick={onFermer}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={idTitre} onClick={(e) => e.stopPropagation()}>
        <div className="modal__entete">
          <h2 id={idTitre} className="carte__titre">{aPayer.titre}</h2>
          <button type="button" className="bouton-retour" onClick={onFermer} aria-label="Fermer">
            <Icone nom="fermer" taille={22} />
          </button>
        </div>

        <p className="montant-grand">{formaterMontant(aPayer.montant)}</p>

        {aPayer.pourMoi ? (
          <p className="texte-petit texte-petit--fonce">
            C’est votre mois : votre part reste chez vous. Déclarez-la pour qu’elle soit comptée avec les autres.
          </p>
        ) : (
          <ol className="etapes">
            <li>
              Envoyez {formaterMontant(aPayer.montant)} à <strong>{d.prenom} {d.nom}</strong>
              {d.telephone && <> au <strong>{afficherTelephone(d.telephone)}</strong></>}.
            </li>
            <li>Recopiez ci-dessous la référence du SMS de confirmation.</li>
          </ol>
        )}

        <form className="formulaire" onSubmit={soumettre} noValidate>
          {erreur && Object.keys(erreurs).length === 0 && <Alerte type="erreur">{erreur.message}</Alerte>}

          {!aPayer.pourMoi && (
            <fieldset className="choix choix--ligne">
              <legend className="champ__label">Moyen de paiement</legend>
              {[['orange_money', 'Orange Money'], ['moov_money', 'Moov Money'], ['especes', 'Espèces']].map(([valeur, libelle]) => (
                <label key={valeur} className={`pilule${moyen === valeur ? ' pilule--active' : ''}`}>
                  <input type="radio" name="moyen" value={valeur} checked={moyen === valeur} onChange={() => setMoyen(valeur)} />
                  {libelle}
                </label>
              ))}
            </fieldset>
          )}

          {mobile && (
            <div className="champ">
              <label className="champ__label" htmlFor={`${idTitre}-ref`}>Référence de la transaction</label>
              <div className={`saisie${erreurs.reference ? ' saisie--invalide' : ''}`}>
                <input id={`${idTitre}-ref`} value={reference} onChange={(e) => setReference(e.target.value)}
                  placeholder="Ex. : CI270105.0900.B12345" autoCapitalize="characters" autoComplete="off" required />
              </div>
              <p className={erreurs.reference ? 'champ__erreur' : 'champ__aide'}>
                {erreurs.reference ?? 'Elle se trouve dans le SMS reçu juste après le transfert.'}
              </p>
            </div>
          )}

          {moyen === 'especes' && !aPayer.pourMoi && (
            <Alerte type="info" icone="info">
              Remettez l’argent en main propre : {d.prenom} confirmera l’avoir reçu.
            </Alerte>
          )}

          <BoutonEnvoi variante="action" envoi={envoi || (mobile && reference.trim().length < 4)}
            texteEnvoi={envoi ? 'Envoi…' : 'Déclarer le paiement'}>
            Déclarer le paiement
          </BoutonEnvoi>
        </form>
      </div>
    </div>
  )
}
