/** What the Claude Code plugin looks like: the elephant above the prompt sleeps until trunkcall is on the phone. Drawn by the plugin's own art file, so this is what people get. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { draw, FRAMES } from '../plugin/hooks/art.tsx'
import { ring } from './sounds.ts'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** True while any of it is on screen. */
function useSeen<T extends Element>(much = 0) {
  const ref = useRef<T>(null), [seen, setSeen] = useState(false)
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: much })
    see.observe(ref.current!)
    return () => see.disconnect()
  }, [much])
  return [ref, seen] as const
}

const Rows = ({ children }: { children: ReactNode }) => <>{children}</>
/** One terminal row. Half blocks become exact halves of a cell, since browser fonts leave gaps between them. */
function Row({ children, color, backgroundColor = 'transparent', dimColor }: { children: ReactNode; color?: string; backgroundColor?: string; dimColor?: boolean }) {
  if (typeof children !== 'string') return <span className="tc-px-row">{children}</span>
  if (!color) return <span className={`tc-px-air ${dimColor ? 'is-dim' : ''}`} style={{ '--n': children.length } as CSSProperties}>{children}</span>
  const [top, low] = children[0] === '█' ? [color, color] : children[0] === '▀' ? [color, backgroundColor] : [backgroundColor, color]
  return <span style={{ '--n': children.length, background: `linear-gradient(${top} 50%, ${low} 50%)` } as CSSProperties} />
}
export function PixelElephant({ calling = false, className = '' }: { calling?: boolean; className?: string }) {
  const [box, seen] = useSeen<HTMLSpanElement>(), [n, setN] = useState(2)
  useEffect(() => {
    if (!seen || calm()) return
    // The plugin's own pace.
    const t = setInterval(() => setN((x) => (x + 1) % FRAMES), calling ? 300 : 1200)
    return () => clearInterval(t)
  }, [seen, calling])
  return <span ref={box} className={`tc-px ${className}`} aria-hidden>{draw(Rows, Row, calling, n)}</span>
}

const STEPS = ['idle', 'type', 'ask', 'call', 'done'] as const
type Step = (typeof STEPS)[number]
const LASTS: Record<Step, number> = { idle: 2800, type: 3000, ask: 2600, call: 4600, done: 3600 }
const ASK = 'Ask Sharma Cycle Works what a full service costs'

export function Terminal({ children }: { children: ReactNode }) {
  const [box, seen] = useSeen<HTMLDivElement>(0.3)
  const [auto, setAuto] = useState(() => !calm()), [step, setStep] = useState<Step>('idle'), [typed, setTyped] = useState(0)
  useEffect(() => {
    if (!auto || !seen) return
    const t = setTimeout(() => setStep(STEPS[(STEPS.indexOf(step) + 1) % STEPS.length]!), LASTS[step])
    return () => clearTimeout(t)
  }, [auto, seen, step])
  useEffect(() => {
    setTyped(0)
    if (step !== 'type' || !seen) return
    const t = setInterval(() => setTyped((n) => Math.min(ASK.length, n + 1)), 45)
    return () => clearInterval(t)
  }, [step, seen])
  const at = STEPS.indexOf(step), calling = step === 'call'
  const show = (to: Step) => { setAuto(false); setStep(to); if (to === 'call') ring() }
  return (
    <section className="tc-wrap tc-cc" aria-labelledby="cc-t">
      <div className="tc-mcp-head"><h2 id="cc-t" className="tc-h2">In Claude Code, it comes with an elephant.</h2><p>It sleeps above your prompt, and wakes up when trunkcall is on the phone. One command adds the MCP and the elephant.</p></div>
      <div className={`tc-cc-term ${calling ? 'is-calling' : ''}`} ref={box}>
        <div className="tc-cc-bar"><i /><i /><i /><span>Example with a made-up shop</span></div>
        <div className="tc-cc-body" role="img" aria-label="A terminal running Claude Code. A small pixel elephant sleeps above the prompt. During a call it wakes up, holds a phone to its ear, and turns the dial on its ear.">
          <div className="tc-cc-log" aria-hidden>
            {at >= 2 && <p className="is-you"><b>›</b>{ASK}</p>}
            {at >= 2 && <p><b>●</b><span>Ring Sharma Cycle Works? <em>{at === 2 ? 'Call now' : 'You said yes'}</em></span></p>}
            {at >= 3 && <p><b>●</b>{calling ? 'Calling Sharma Cycle Works now' : 'Call ended'}</p>}
            {at >= 4 && <p><b>●</b><span>₹450, ready by this evening. <mark>PAKKA</mark></span></p>}
          </div>
          <div className="tc-cc-above" aria-hidden><span>{calling ? 'On the phone with Sharma Cycle Works' : 'trunkcall is asleep'}</span><PixelElephant calling={calling} /></div>
          <div className="tc-cc-prompt" aria-hidden><b>›</b><span>{step === 'type' ? ASK.slice(0, typed) : ''}<i /></span></div>
        </div>
      </div>
      <div className="tc-cc-foot">
        <div className="tc-tabs" role="group" aria-label="What the elephant is doing">
          <button type="button" aria-pressed={auto} onClick={() => { setAuto(true); setStep('idle') }}>Play it all</button>
          <button type="button" aria-pressed={!auto && step === 'idle'} onClick={() => show('idle')}>Asleep</button>
          <button type="button" aria-pressed={!auto && calling} onClick={() => show('call')}>On a call</button>
        </div>
        {children}
      </div>
    </section>
  )
}
