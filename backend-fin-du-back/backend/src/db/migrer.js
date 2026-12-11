// Applique les migrations : les fichiers .sql du dossier migrations/, dans l'ordre de leur nom.
// Chaque migration n'est appliquée qu'une seule fois : on note celles déjà faites
// dans la table schema_migrations.
//
// Utilisation : npm run migrer

import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { pool } from './pool.js'

const dossier = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations')

async function migrer() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      nom TEXT PRIMARY KEY,
      appliquee_le TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `)

  const { rows } = await pool.query('SELECT nom FROM schema_migrations')
  const dejaFaites = new Set(rows.map((ligne) => ligne.nom))

  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.sql')).sort()

  for (const fichier of fichiers) {
    if (dejaFaites.has(fichier)) {
      console.log(`✔ déjà appliquée : ${fichier}`)
      continue
    }

    const sql = await readFile(path.join(dossier, fichier), 'utf8')
    const client = await pool.connect()
    try {
      // Transaction : soit toute la migration réussit, soit rien n'est modifié.
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (nom) VALUES ($1)', [fichier])
      await client.query('COMMIT')
      console.log(`✚ appliquée : ${fichier}`)
    } catch (erreur) {
      await client.query('ROLLBACK')
      throw new Error(`Échec de la migration ${fichier} : ${erreur.message}`)
    } finally {
      client.release()
    }
  }
}

try {
  await migrer()
  console.log('Base de données à jour.')
} catch (erreur) {
  console.error(erreur.message)
  process.exitCode = 1
} finally {
  await pool.end()
}
