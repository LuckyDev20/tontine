import pg from 'pg'
import { config } from '../config.js'

// Un "pool" garde quelques connexions ouvertes vers PostgreSQL et les réutilise :
// c'est beaucoup plus rapide que d'ouvrir une connexion à chaque requête.
export const pool = new pg.Pool({ connectionString: config.databaseUrl })
