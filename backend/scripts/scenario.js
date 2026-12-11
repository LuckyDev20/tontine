// Scénario de démonstration : il appelle l'API comme le ferait l'application.
// 1. Trois personnes créent un compte (ou se connectent si le compte existe déjà)
// 2. Awa crée une tontine de 3 membres et y participe
// 3. Issa et Ali la rejoignent avec le code d'invitation
// 4. La tontine démarre : on affiche le calendrier des tours
//
// Utilisation (l'API doit tourner avec "npm run dev" dans un autre terminal) :
//   npm run scenario

const API = 'http://localhost:3000/api'

async function appeler(methode, chemin, corps, jeton) {
  const reponse = await fetch(API + chemin, {
    method: methode,
    headers: {
      'Content-Type': 'application/json',
      ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    },
    body: corps ? JSON.stringify(corps) : undefined,
  })
  const donnees = await reponse.json()
  if (!reponse.ok) {
    throw new Error(`${methode} ${chemin} → ${reponse.status} : ${donnees.erreur} ${JSON.stringify(donnees.details ?? '')}`)
  }
  return donnees
}

// Crée le compte, ou se connecte s'il existe déjà (le script peut être relancé)
async function compte(telephone, prenom, nom) {
  const motDePasse = 'motdepasse123'
  try {
    return (await appeler('POST', '/auth/inscription', { telephone, prenom, nom, motDePasse })).jeton
  } catch {
    return (await appeler('POST', '/auth/connexion', { telephone, motDePasse })).jeton
  }
}

// Le mois prochain, au format AAAA-MM
const maintenant = new Date()
const moisProchain = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth() + 1, 1))
const moisDebut = moisProchain.toISOString().slice(0, 7)

const awa = await compte('70 00 00 01', 'Awa', 'Test')
const issa = await compte('70 00 00 02', 'Issa', 'Test')
const ali = await compte('70 00 00 03', 'Ali', 'Test')
console.log('✔ Comptes prêts : Awa, Issa, Ali')

const { tontine } = await appeler('POST', '/tontines', {
  nom: `Tontine de démonstration ${maintenant.toLocaleTimeString('fr-FR')}`,
  montantMensuel: 10000,
  nombreMembres: 3,
  moisDebut,
  type: 'simple',
  responsableParticipe: true,
  accepterEngagement: true,
}, awa)
console.log(`✔ Awa a créé « ${tontine.nom} », code d'invitation : ${tontine.code_invitation}`)

const apercu = await appeler('GET', `/tontines/invitation/${tontine.code_invitation}`, null, issa)
console.log(`✔ Issa voit l'invitation : ${apercu.tontine.montant_mensuel} F/mois, ${apercu.tontine.places_restantes} place(s) restante(s)`)

await appeler('POST', '/tontines/rejoindre', { code: tontine.code_invitation, accepterEngagement: true }, issa)
console.log('✔ Issa a rejoint la tontine')

const resultat = await appeler('POST', '/tontines/rejoindre', { code: tontine.code_invitation, accepterEngagement: true }, ali)
console.log(`✔ Ali a rejoint la tontine — démarrée : ${resultat.tontineDemarree ? 'oui' : 'non'}`)

const detail = await appeler('GET', `/tontines/${tontine.id}`, null, issa)
console.log('\nCalendrier des tours (vu par Issa) :')
for (const tour of detail.tours) {
  console.log(`  Tour ${tour.numero} — ${tour.mois.slice(0, 7)} — paiement avant le ${tour.date_limite} — reçoit : ${tour.beneficiaire_prenom}`)
}
console.log(`\nIssa voit les numéros de téléphone des membres : ${detail.membres.some((m) => m.telephone) ? 'oui' : 'non (normal, il n\'est pas responsable)'}`)
