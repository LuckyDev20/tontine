// 10000 → "10 000 F"
export function formatMontant(montant) {
  return `${String(montant).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`
}

// Partage un montant en parts entières aussi égales que possible.
// 1 000 F entre 3 personnes → [334, 333, 333] : aucun franc ne se perd.
export function partager(total, nombre) {
  const base = Math.floor(total / nombre)
  const reste = total - base * nombre
  return Array.from({ length: nombre }, (_, i) => base + (i < reste ? 1 : 0))
}
