import { config } from '../config.js'

// Envoi d'un email. Pour l'instant, aucun service d'envoi n'est branché :
// en développement, l'email est simplement affiché dans le terminal.
// Plus tard, on renseignera EMAIL_API_URL et EMAIL_API_CLE pour utiliser un vrai service
// (beaucoup proposent une offre gratuite suffisante pour démarrer).
export async function envoyerEmail({ a, sujet, texte }) {
  if (!config.emailApiUrl) {
    console.log(`\n[email non envoyé : aucun service configuré]\nÀ : ${a}\nSujet : ${sujet}\n${texte}\n`)
    return
  }
  const reponse = await fetch(config.emailApiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.emailApiCle}` },
    body: JSON.stringify({ from: config.emailExpediteur, to: a, subject: sujet, text: texte }),
  })
  if (!reponse.ok) throw new Error(`Échec de l'envoi de l'email (${reponse.status})`)
}
