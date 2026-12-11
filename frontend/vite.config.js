import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En développement, toutes les requêtes vers /api sont transmises au backend (port 3000).
    // Pour le navigateur, le frontend et l'API ont donc la même adresse : pas de souci de CORS,
    // et le code peut simplement appeler "/api/...".
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
