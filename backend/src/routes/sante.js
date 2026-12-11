import { Router } from 'express'
import { pool } from '../db/pool.js'

// Route de "santé" : permet de vérifier que l'API tourne ET qu'elle parle à la base.
// GET /api/sante
export const routeSante = Router()

routeSante.get('/', async (requete, reponse) => {
  const { rows } = await pool.query('SELECT now() AS heure_base, current_database() AS base')
  reponse.json({
    statut: 'ok',
    base: rows[0].base,
    heure_base: rows[0].heure_base,
  })
})
