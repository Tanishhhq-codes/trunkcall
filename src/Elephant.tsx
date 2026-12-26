/** The elephant: its ear is a telephone dial. */
const W = 720, H = 620, CX = 478, CY = 306
/** Ten holes, set out as on a real dial: 1 at the top right, then round to the left. */
const HOLES = Array.from({ length: 10 }, (_, i) => { const a = ((-60 - i * 30) * Math.PI) / 180; return [CX + 168 * Math.cos(a), CY + 168 * Math.sin(a)] as const })
const ringOf = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const WHEEL = ringOf(CX, CY, 222) + ringOf(CX, CY, 92) + HOLES.map(([x, y]) => ringOf(x, y, 38)).join('')
const RIBS = 'M92 306c22 10 50 11 78 5M84 342c24 10 54 11 84 5M78 378c26 9 56 10 88 4M74 412c28 7 62 7 92 2'

/** The head without its dial. Asleep when there is nothing to do. */
const Face = ({ asleep }: { asleep?: boolean }) => (
  <>
    <path className="tc-red" d="M480 74C440 14 330-6 250 40 210 14 140 40 112 104 84 170 96 230 84 310c-6 44-14 80-14 126h104c2-22 8-38 18-48 24 78 110 150 250 156z" />
    <path className="tc-tusk" d="M210 372c4 60-20 110-104 128 70 34 158 0 172-86z" />
    <path className="tc-ribs" d={RIBS} />
    <rect className="tc-dial" x="58" y="432" width="128" height="26" rx="5" />
    {asleep ? <path className="tc-ribs" d="M138 206c20 20 58 20 78 0" /> : (
      <>
        <path className="tc-tusk" d="M140 218c18-30 56-32 76-4-20 18-54 20-76 4z" />
        <circle className="tc-gap" cx="178" cy="211" r="12.500" />
        <path className="tc-lid" d="M134 208c20-26 62-30 88-2" />
      </>
    )}
    <path className="tc-dial" d="M150 96l14 22-14 22-14-22zM177 92a7 7 0 1 0 14 0a7 7 0 1 0-14 0M207 76a7 7 0 1 0 14 0a7 7 0 1 0-14 0M123 156a7 7 0 1 0 14 0a7 7 0 1 0-14 0M116 186a6 6 0 1 0 12 0a6 6 0 1 0-12 0M238 66a6 6 0 1 0 12 0a6 6 0 1 0-12 0" />
    <circle className="tc-gap" cx={CX} cy={CY} r="236" />
  </>
)

/** The mascot, standing still: at the switchboard, on empty pages and on a dead line. */
export const Mascot = ({ asleep, className = '' }: { asleep?: boolean; className?: string }) => (
  <svg viewBox={`0 0 ${W} ${H}`} className={`tc-mascot ${className}`} aria-hidden>
    <Face asleep={asleep} />
    <circle className="tc-tusk" cx={CX} cy={CY} r="84" />
    <path d={WHEEL} fillRule="evenodd" className="tc-dial" />
  </svg>
)

/** The same drawing as plain shapes, for the version made of typed characters. Blue in a tone means cream. */
export const DIAL = { path: WHEEL, x: CX, y: CY }
export const FACE: [string, string][] = [
  ['M480 74C440 14 330-6 250 40 210 14 140 40 112 104 84 170 96 230 84 310c-6 44-14 80-14 126h104c2-22 8-38 18-48 24 78 110 150 250 156zM70 436c-2 70 0 130-44 132-14 0-20-8-22-22l-4 40c60 30 160 0 174-150z', '#f00'],
  ['M210 372c4 60-20 110-104 128 70 34 158 0 172-86z', '#fff'],
  ['M58 432h128v26h-128zM150 96l14 22-14 22-14-22z', '#ff0'],
  ['M140 218c18-30 56-32 76-4-20 18-54 20-76 4z', '#fff'],
  [ringOf(CX, CY, 84), '#fff'],
]
