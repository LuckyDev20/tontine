import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth.js'
import { Badge } from '../Badge.jsx'
import { Icone } from '../Icone.jsx'
import { afficherTelephone, formaterMontant, lienWhatsApp } from '../../utils/format.js'
import { formaterJourMois, formaterMoisAnnee, joursJusqua } from '../../utils/dates.js'
import { BADGE_DE_SITUATION, badgeCaution } from '../../utils/statut.js'

// Onglet « Ce mois » (E7).
// Un membre voit SA situation ; le responsable voit en plus celle de tout le monde (RG-24b).
export function OngletCeMois({ detail, suivi, onPayer }) {
  const { tontine, tours } = detail
  const { tour, role } = suivi
  const gestionnaire = role.responsable || role.suppleant

  // La tontine attend encore des membres
  if (tontine.statut === 'en_attente') {
    return (
      <div className="carte">
        <p className="texte-fort">En attente des membres</p>
        <p className="texte-petit">
          {detail.membres.filter((m) => m.statut !== 'parti').length} inscrit(s) sur {tontine.nombre_membres}.
          La tontine démarrera automatiquement quand le dernier membre la rejoindra.
        </p>
        {gestionnaire && <Link to="?onglet=membres" className="lien">Partager le lien d’invitation</Link>}
      </div>
    )
  }

  const moi = suivi.membres.find((m) => m.adhesion_id === role.adhesionId)

  return (
    <div className="pile pile--large">
      {tour?.statut === 'a_venir' && (
        <div className="carte">
          <p className="texte-fort">La tontine commence en {formaterMoisAnnee(tour.mois)}</p>
          <p className="texte-petit">
            Tous les membres sont inscrits. Premier bénéficiaire : {tour.beneficiaire_prenom} {tour.beneficiaire_nom}.
            Les cotisations s’ouvrent le 1er du mois.
          </p>
        </div>
      )}

      {moi && <MaCotisation suivi={suivi} moi={moi} onPayer={onPayer} />}

      {tour?.statut === 'en_cours' && (
        <div className="carte">
          <div className="ligne-icone">
            <span className="pastille pastille--petite"><Icone nom="cadeau" taille={20} /></span>
            <div>
              <p className="texte-fort">Ce mois, {tour.beneficiaire_prenom} reçoit la cagnotte</p>
              {suivi.compte_du_mois && <p className="texte-petit">{texteCompte(suivi.compte_du_mois)}</p>}
            </div>
          </div>
        </div>
      )}

      {moi && <MonTour tontine={tontine} tours={tours} adhesionId={role.adhesionId} />}
      {moi && <MaCaution suivi={suivi} moi={moi} onPayer={onPayer} />}
      {moi && <MesDettes moi={moi} suivi={suivi} onPayer={onPayer} />}

      {suivi.mes_creances?.length > 0 && (
        <div className="carte">
          <p className="texte-fort">On vous doit</p>
          {suivi.mes_creances.map((c) => (
            <p key={c.id} className="texte-petit">
              {c.debiteur_prenom} {c.debiteur_nom} : {formaterMontant(c.montant)}
            </p>
          ))}
        </div>
      )}

      {gestionnaire && <SuiviResponsable suivi={suivi} onPayer={onPayer} />}
    </div>
  )
}

// Carte « À payer ce mois »
function MaCotisation({ suivi, moi, onPayer }) {
  const { utilisateur } = useAuth()
  const { tour, payer_a: payerA } = suivi
  if (!moi.cotisation_id || !tour) return null

  const badge = BADGE_DE_SITUATION[moi.situation]
  const benef = payerA?.cotisation
  const pourMoi = benef?.telephone === utilisateur.telephone // c'est mon mois : je reçois
  const jours = joursJusqua(tour.date_limite)
  const aRegler = moi.situation === 'a_payer' || moi.situation === 'en_retard'

  return (
    <section className="carte carte--tontine">
      <div className="carte__haut">
        <h2 className="texte-fort">{pourMoi ? 'Ma part du mois' : 'À payer ce mois'}</h2>
        {badge && <Badge statut={badge} />}
      </div>
      <p className="montant-grand">{formaterMontant(moi.montant_du)}</p>

      {pourMoi ? (
        <p className="texte-petit texte-petit--fonce">C’est votre mois : vous recevez la cagnotte !</p>
      ) : benef && (
        <p className="texte-petit texte-petit--fonce">
          à <strong>{benef.prenom} {benef.nom}</strong><br />
          Orange Money : <a className="lien" href={`tel:${benef.telephone}`}>{afficherTelephone(benef.telephone)}</a>
        </p>
      )}

      {aRegler && (
        <p className={`indication indication--carte${moi.situation === 'en_retard' ? ' indication--retard' : ''}`}>
          <Icone nom="horloge" taille={16} />
          {moi.situation === 'en_retard'
            ? `Date limite dépassée (${formaterJourMois(tour.date_limite)}) : une pénalité de 5 % s’applique`
            : `Avant le ${formaterJourMois(tour.date_limite)}${jours === 0 ? ' · aujourd’hui' : jours > 0 ? ` · dans ${jours} jour${jours > 1 ? 's' : ''}` : ''}`}
        </p>
      )}
      {moi.situation === 'en_attente_confirmation' && (
        <p className="texte-petit">Paiement déclaré : {benef?.prenom} doit confirmer l’avoir reçu.</p>
      )}

      {aRegler && (
        <button type="button" className="bouton bouton--action" onClick={() => onPayer({
          objet: 'cotisation', objetId: moi.cotisation_id, montant: moi.montant_du,
          titre: pourMoi ? 'Déclarer ma part' : 'J’ai payé ma cotisation', destinataire: benef, pourMoi,
        })}>
          {pourMoi ? 'Déclarer ma part' : 'J’ai payé'}
        </button>
      )}
    </section>
  )
}

// Carte « Votre tour »
function MonTour({ tontine, tours, adhesionId }) {
  const monTour = tours.find((t) => t.beneficiaire_id === adhesionId && t.statut !== 'supprime')
  if (!monTour) return null
  const cagnotte = tontine.montant_mensuel * tontine.nombre_membres
  const recu = cagnotte - Math.round((cagnotte * tontine.taux_commission) / 10000)

  return (
    <div className="carte carte--accent">
      <p className="texte-fort">Votre tour : {formaterMoisAnnee(monTour.mois)}</p>
      <p className="texte-petit texte-petit--fonce">
        {monTour.statut === 'cloture'
          ? `Vous avez reçu la cagnotte de ${formaterMontant(recu)}.`
          : `Vous recevrez ${formaterMontant(recu)}.`}
      </p>
    </div>
  )
}

// Carte « Ma caution » (RG-32)
function MaCaution({ suivi, moi, onPayer }) {
  if (!moi.caution_id) return null
  const badge = badgeCaution(moi)
  const resp = suivi.payer_a?.responsable
  const aVerser = badge === 'a_payer' && moi.caution_a_verser > 0

  return (
    <section className="carte carte--tontine">
      <div className="carte__haut">
        <h2 className="texte-fort">Ma caution : {formaterMontant(moi.montant_caution)}</h2>
        <Badge statut={badge} />
      </div>
      <p className="texte-petit">Gardée par le responsable, rendue en fin de cycle.</p>
      {badge === 'en_attente' && <p className="texte-petit">Versement déclaré : {resp?.prenom} doit le confirmer.</p>}
      {aVerser && resp && (
        <>
          <p className="texte-petit texte-petit--fonce">
            {moi.statut_caution === 'entamee' ? 'À compléter' : 'À verser'} : {formaterMontant(moi.caution_a_verser)} à {resp.prenom} {resp.nom} ({afficherTelephone(resp.telephone)})
          </p>
          <button type="button" className="bouton bouton--secondaire" onClick={() => onPayer({
            objet: 'caution', objetId: moi.caution_id, montant: moi.caution_a_verser,
            titre: 'J’ai versé ma caution', destinataire: resp,
          })}>
            J’ai versé ma caution
          </button>
        </>
      )}
    </section>
  )
}

// Pénalités (RG-17) et dettes (impayés, départ…) à régler
function MesDettes({ moi, suivi, onPayer }) {
  const resp = suivi.payer_a?.responsable
  const lignes = [
    ...moi.penalites_dues.map((p) => ({
      cle: `p${p.id}`, libelle: 'Pénalité de retard', montant: p.montant, enAttente: p.en_attente,
      paiement: { objet: 'penalite', objetId: p.id, montant: p.montant, titre: 'Payer la pénalité', destinataire: resp },
    })),
    ...moi.dettes_ouvertes.map((d) => {
      const [prenom, ...nom] = d.creancier.split(' ')
      const destinataire = { prenom, nom: nom.join(' '), telephone: d.creancier_telephone }
      return {
        cle: `d${d.id}`, libelle: `Dette envers ${d.creancier}`, montant: d.montant, enAttente: d.en_attente,
        paiement: { objet: 'dette', objetId: d.id, montant: d.montant, titre: 'Rembourser', destinataire },
      }
    }),
  ]
  if (lignes.length === 0) return null

  return (
    <section className="carte carte--tontine carte--alerte">
      <h2 className="texte-fort">À régler</h2>
      {lignes.map((l) => (
        <div key={l.cle} className="ligne-a-regler">
          <div>
            <p className="texte-petit texte-petit--fonce">{l.libelle}</p>
            <p className="texte-fort">{formaterMontant(l.montant)}</p>
          </div>
          {l.enAttente
            ? <Badge statut="en_attente" />
            : <button type="button" className="bouton bouton--petit" onClick={() => onPayer(l.paiement)}>Payer</button>}
        </div>
      ))}
    </section>
  )
}

// Vue du responsable : qui a payé, qui relancer, ce qu'il doit verser lui-même
function SuiviResponsable({ suivi, onPayer }) {
  const { tour, resume, compte_du_mois: compte } = suivi
  const pourcentage = compte?.total ? Math.round((compte.payes / compte.total) * 100) : 0

  return (
    <>
      <h2 className="titre-section">Suivi du responsable</h2>

      {tour?.statut === 'en_cours' && compte && (
        <section className="carte carte--tontine">
          <p className="texte-fort">Cotisations de {formaterMoisAnnee(tour.mois)}</p>
          <div className="progression__barre" role="progressbar" aria-valuenow={pourcentage} aria-valuemin={0}
            aria-valuemax={100} aria-label="Cotisations payées">
            <span style={{ width: `${pourcentage}%` }} />
          </div>
          <p className="texte-petit texte-petit--fonce">{compte.payes} sur {compte.total} ont payé</p>
          {resume?.en_attente_confirmation > 0 && (
            <Link to="/a-confirmer" className="lien">{resume.en_attente_confirmation} paiement(s) à confirmer</Link>
          )}
        </section>
      )}

      {resume?.a_relancer.length > 0 && (
        <section className="carte carte--tontine">
          <p className="texte-fort">À relancer</p>
          {resume.a_relancer.map((m) => (
            <div key={m.telephone} className="ligne-a-regler">
              <p>{m.prenom} {m.nom}</p>
              <div className="actions-contact">
                <a className="bouton-icone" href={`tel:${m.telephone}`} aria-label={`Appeler ${m.prenom}`}>
                  <Icone nom="telephone" />
                </a>
                <a className="bouton-icone bouton-icone--whatsapp" target="_blank" rel="noreferrer"
                  aria-label={`Écrire à ${m.prenom} sur WhatsApp`}
                  href={lienWhatsApp(m.telephone, `Bonjour ${m.prenom}, petit rappel : ta cotisation E-Tontine de ${formaterMoisAnnee(tour.mois)} n’est pas encore payée.`)}>
                  <Icone nom="message" />
                </a>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="carte carte--tontine">
        <p className="texte-fort">Situation des membres</p>
        <ul className="liste-membres">
          {suivi.membres.filter((m) => m.statut_membre !== 'parti').map((m) => (
            <li key={m.adhesion_id}>
              <span>{m.prenom} {m.nom}{m.statut_membre === 'suspendu' && <span className="texte-petit"> · suspendu</span>}</span>
              {BADGE_DE_SITUATION[m.situation]
                ? <Badge statut={BADGE_DE_SITUATION[m.situation]} />
                : <span className="texte-petit">caution : {badgeCaution(m) === 'paye' ? 'versée' : 'à verser'}</span>}
            </li>
          ))}
        </ul>
      </section>

      {suivi.versements_a_faire?.length > 0 && (
        <section className="carte carte--tontine carte--alerte">
          <p className="texte-fort">Vos versements à faire</p>
          {suivi.versements_a_faire.map((v) => (
            <div key={v.id} className="ligne-a-regler">
              <div>
                <p className="texte-petit texte-petit--fonce">{LIBELLES_VERSEMENT[v.motif] ?? v.motif} · {v.beneficiaire_prenom} {v.beneficiaire_nom}</p>
                <p className="texte-fort">{formaterMontant(v.montant)}</p>
              </div>
              <button type="button" className="bouton bouton--petit" onClick={() => onPayer({
                objet: 'versement', objetId: v.id, montant: v.montant, titre: 'J’ai versé',
                destinataire: { prenom: v.beneficiaire_prenom, nom: v.beneficiaire_nom },
              })}>J’ai versé</button>
            </div>
          ))}
        </section>
      )}
    </>
  )
}

// "Personne n'a encore payé" / "1 membre sur 3 a déjà payé" / "2 membres sur 3 ont déjà payé"
function texteCompte({ payes, total }) {
  if (payes === 0) return `Personne n’a encore payé (${total} membres)`
  if (payes === total) return 'Tout le monde a payé'
  return payes === 1 ? `1 membre sur ${total} a déjà payé` : `${payes} membres sur ${total} ont déjà payé`
}

const LIBELLES_VERSEMENT = {
  caution: 'Caution utilisée',
  garantie: 'Garantie (impayé)',
  redistribution: 'Redistribution des pénalités',
  restitution_caution: 'Restitution de caution',
}
