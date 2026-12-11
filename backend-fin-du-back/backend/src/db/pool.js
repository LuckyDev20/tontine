import pg from 'pg'
import { config } from '../config.js'

// Par défaut, la bibliothèque pg transforme les colonnes DATE en objets Date JavaScript,
// à minuit dans le fuseau horaire de l'ordinateur : "2027-01-01" peut alors devenir
// le 31 décembre à 23 h ! On garde donc les dates telles quelles, en texte "AAAA-MM-JJ".
// (1082 est l'identifiant interne du type DATE dans PostgreSQL.)
pg.types.setTypeParser(1082, (valeur) => valeur)

// Les identifiants sont de type BIGINT. Par prudence, pg les renvoie en texte ("12"),
// car un BIGINT peut dépasser la limite des nombres JavaScript (environ 9 millions de milliards).
// Nos identifiants n'atteindront jamais cette limite : on les convertit en nombres.
// (20 est l'identifiant interne du type BIGINT.)
pg.types.setTypeParser(20, (valeur) => Number(valeur))

// Un "pool" garde quelques connexions ouvertes vers PostgreSQL et les réutilise :
// c'est beaucoup plus rapide que d'ouvrir une connexion à chaque requête.
export const pool = new pg.Pool({ connectionString: config.databaseUrl })

// Exécute une fonction dans une transaction : si une erreur survient, tout est annulé.
// Exemple : rejoindre une tontine crée une adhésion, une caution et parfois tout le calendrier ;
// soit tout est enregistré, soit rien.
export async function transaction(fonction) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const resultat = await fonction(client)
    await client.query('COMMIT')
    return resultat
  } catch (erreur) {
    await client.query('ROLLBACK')
    throw erreur
  } finally {
    client.release()
  }
}
