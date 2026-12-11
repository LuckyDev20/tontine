// Le logo de la maquette (cadre « Logo » dans Figma) :
// le cercle = les membres, le point orange = celui qui reçoit ce mois-ci, la pièce = la cagnotte.

const ANGLES = [-90, -30, 30, 90, 150, 210]

export function LogoSymbole({ taille = 48 }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="17" fill="#DBEAFE" opacity="0.6" />
      {ANGLES.map((angle, i) => {
        const radians = (angle * Math.PI) / 180
        return (
          <circle
            key={angle}
            cx={24 + 17 * Math.cos(radians)}
            cy={24 + 17 * Math.sin(radians)}
            r="4.5"
            fill={i === 0 ? 'var(--orange)' : 'var(--bleu)'}
          />
        )
      })}
      <circle cx="24" cy="24" r="6.5" fill="none" stroke="var(--orange)" strokeWidth="3" />
      <circle cx="24" cy="24" r="2.8" fill="var(--orange)" />
    </svg>
  )
}

export function LogoComplet() {
  return (
    <div className="logo-complet">
      <LogoSymbole taille={44} />
      <span className="logo-texte">
        <span className="logo-texte__e">E-</span>Tontine
      </span>
    </div>
  )
}
