/** The brand: an elephant whose ear is a telephone dial and whose trunk is the cord. A trunk call. */
const around = (n: number, cx: number, cy: number, r: number, from: number, step: number) =>
  Array.from({ length: n }, (_, i) => { const a = ((from - i * step) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const })
const HOLES = around(7, 43, 29, 11.4, -30, 40)

/** Simple enough to read at 16 px. public/favicon.svg is this drawing, written by scripts/share.ts. */
export function Mark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`tc-mark ${className}`} aria-hidden>
      <path className="tc-red" d="M46 9C41 1.500 30 0 23.500 4.500 19 2 14 6 12.500 11 10.500 17 12 24 11.500 30v9h10c3 7 10 11.500 21 11z" />
      <path className="tc-trunk" d="M16.500 37.500v9.500c0 7-3 10-7 10-3 0-5-1.800-5.500-4.500" />
      <path className="tc-trunk-ribs" d="M11.500 41.200h10M11.500 45.200h10" />
      <path className="tc-tusk" d="M24.500 38.500c.5 6-1.500 10.500-6 14 7.500 1.500 13.500-2 15-9z" />
      <circle className="tc-gap" cx="43" cy="29" r="20.500" />
      <circle className="tc-dial" cx="43" cy="29" r="18.500" />
      {HOLES.map(([x, y]) => <circle key={x} className="tc-gap" cx={x.toFixed(1)} cy={y.toFixed(1)} r="3.100" />)}
      <circle className="tc-red" cx="43" cy="29" r="4.200" />
      <circle className="tc-gap" cx="17" cy="23" r="2.300" />
    </svg>
  )
}

/** The elephant and the name. Its lamp lights while a call is connected. */
export const Logo = ({ connected = false, className = '' }: { connected?: boolean; className?: string }) => (
  <span className={`tc-logo ${connected ? 'is-connected' : ''} ${className}`}><Mark /><span>trunkcall</span></span>
)
