/** The elephant at the top of the home page. Its ear is a dial that picks the sample call; its trunk is the cord, drawn by Cord from the collar down. */
import { Text } from '@astryxdesign/core/Text'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { SCENARIOS } from './hear.ts'
import { ticks } from './sounds.ts'

const W = 720, H = 620, CX = 478, CY = 306
/** Ten holes, set out as on a real dial: 1 at the top right, then round to the left. */
const HOLES = Array.from({ length: 10 }, (_, i) => { const a = ((-60 - i * 30) * Math.PI) / 180; return [CX + 168 * Math.cos(a), CY + 168 * Math.sin(a)] as const })
const ringOf = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const WHEEL = ringOf(CX, CY, 222) + ringOf(CX, CY, 92) + HOLES.map(([x, y]) => ringOf(x, y, 38)).join('')
const RIBS = 'M92 306c22 10 50 11 78 5M84 342c24 10 54 11 84 5M78 378c26 9 56 10 88 4M74 412c28 7 62 7 92 2'
const SHORT: Record<string, string> = { bike: 'Bike' }
const spot = ([x, y]: readonly [number, number]) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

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

export function Elephant({ id, onPick }: { id: string; onPick: (id: string) => void }) {
  const turn = useMotionValue(0)
  const still = useReducedMotion()
  const dial = (to: string) => {
    onPick(to)
    if (still) return
    // The hole goes round to the finger stop, then the dial runs back.
    const n = SCENARIOS.findIndex((s) => s.id === to)
    void animate(turn, [0, 58 + n * 30, 0], { duration: 0.95, times: [0, 0.42, 1], ease: ['easeOut', 'linear'] })
    ticks(3 + n, 0.42, 0.5)
  }
  return (
    <div className="tc-elephant">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <g filter="url(#tc-print)">
          <Face />
        </g>
        <circle className="tc-tusk" cx={CX} cy={CY} r="84" />
        {HOLES.map(([x, y], i) => <text key={i} x={x} y={y} className={`tc-digit ${i < SCENARIOS.length ? 'is-taken' : ''}`}>{(i + 1) % 10}</text>)}
      </svg>
      <fieldset className="tc-holes">
        <legend className="sr-only">Dial a sample call</legend>
        {SCENARIOS.map((s, i) => (
          <label key={s.id} className="tc-hole" style={spot(HOLES[i]!)}>
            <input type="radio" name="dial" aria-label={s.label} checked={s.id === id} onChange={() => dial(s.id)} />
            <span aria-hidden>{SHORT[s.id] ?? s.label}</span>
          </label>
        ))}
      </fieldset>
      <svg viewBox={`0 0 ${W} ${H}`} className="tc-wheel" aria-hidden>
        <motion.path d={WHEEL} fillRule="evenodd" className="tc-dial" style={{ rotate: turn, originX: `${CX}px`, originY: `${CY}px`, transformBox: 'view-box' }} />
        {/* The finger stop. */}
        <path className="tc-stop" d="M722 296c-24 0-44 8-62 26" />
      </svg>
      <span className="tc-number" style={spot([CX, CY])} aria-hidden>
        <Text type="supporting" color="inherit">Sample call</Text>
        <Text type="large" weight="bold" color="inherit">{SCENARIOS.find((s) => s.id === id)!.label}</Text>
      </span>
      <span data-trunk className="tc-collar" style={spot([122, 446])} aria-hidden />
    </div>
  )
}
