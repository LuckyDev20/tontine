import { ajouterMois, dateLimite } from '../utils/dates.js'

// Génère le calendrier des tours d'une tontine (RG-02, RG-06, RG-08, RG-09) :
// - un tour par membre, donc N membres = N mois ;
// - le membre inscrit en 1er reçoit au 1er mois, le 2e au 2e mois, etc. ;
// - chaque membre apparaît exactement une fois.
export function genererCalendrier({ debut, jourLimite, adhesions }) {
  const parOrdre = [...adhesions].sort((a, b) => a.ordre - b.ordre)

  return parOrdre.map((adhesion, index) => {
    const mois = ajouterMois(debut, index)
    return {
      numero: index + 1,
      mois,
      dateLimite: dateLimite(mois, jourLimite),
      beneficiaireId: adhesion.id,
    }
  })
}
