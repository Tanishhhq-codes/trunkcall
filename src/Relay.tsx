/** One example request followed through the six Sarvam products: each stage shows the same words in a new shape. */
import { useEffect, useRef, useState } from 'react'

const STAGES = [
  { model: 'Saaras', does: 'hears you', tone: '#ffb81f' },
  { model: 'Mayura', does: 'speaks their language', tone: '#ff8fb1' },
  { model: 'Sarvam 105B', does: 'works out what to ask', tone: '#ff7a3d' },
  { model: 'Voice Agents', does: 'rings the shop', tone: '#6fe0a8' },
  { model: 'Bulbul', does: 'speaks like a person', tone: '#8fb4ff' },
  { model: 'Prism', does: 'checks they meant it', tone: '#c9a6ff' },
]
const HEARD = 'Bhai, bike servicing kitne ki hogi, aaj ho jayegi?'.split(' ')
const Wave = ({ n = 36 }: { n?: number }) => <span className="tc-wave" aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 9) * -0.13}s`, height: `${30 + 70 * Math.abs(Math.sin(i * 0.7))}%` }} />)}</span>
const SHOWS = [
  <><Wave /><p className="tc-relay-big">{HEARD.map((w, i) => <span key={i} style={{ animationDelay: `${0.25 + i * 0.16}s` }}>{`${w} `}</span>)}</p></>,
  <div className="tc-relay-say">{[['தமிழ்', 'Final price எவ்ளோ?'], ['বাংলা', 'Final price-টা কত?'], ['मराठी', 'Final price किती?']].map(([k, v], i) => <p key={k} style={{ animationDelay: `${i * 0.3}s` }}><small>{k}</small>{v}</p>)}</div>,
  <ul className="tc-relay-slip">{[['Price', 'final price kitna hoga'], ['Today', 'aaj ho jayega kya'], ['Time', 'kitna time lagega']].map(([k, v], i) => <li key={k} style={{ animationDelay: `${i * 0.25}s` }}><b>{k}</b><span>{v}</span></li>)}</ul>,
  <><div className="tc-relay-ring" aria-hidden><i /><i /><i /><b>✆</b></div><p className="tc-relay-big">Sharma Auto is ringing</p></>,
  <><p className="tc-relay-big">“Namaste, main ek AI assistant bol rahi hoon…”</p><Wave n={52} /></>,
  <div className="tc-relay-odds">{[['“Barah sau, final.”', 97], ['“Dekhte hain, hazaar ke aaspaas.”', 4]].map(([k, v], i) => <div key={k}><p>{k}</p><i style={{ '--w': `${v}%`, animationDelay: `${0.3 + i * 0.4}s` } as React.CSSProperties} /><b>{`${v}% firm`}</b></div>)}</div>,
]

export function Relay() {
  const [at, setAt] = useState(0)
  const [auto, setAuto] = useState(false)
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const see = new IntersectionObserver(([e]) => setAuto(e!.isIntersecting), { threshold: 0.4 })
    see.observe(box.current!)
    return () => see.disconnect()
  }, [])
  useEffect(() => {
    if (!auto) return
    const t = setTimeout(() => setAt((n) => (n + 1) % STAGES.length), 4200)
    return () => clearTimeout(t)
  }, [at, auto])
  return (
    <section id="sarvam" ref={box} aria-labelledby="sarvam-t" className={`tc-wrap tc-relay ${auto ? 'is-auto' : ''}`} style={{ '--tone': STAGES[at]!.tone } as React.CSSProperties}>
      <h2 id="sarvam-t" className="tc-h2">The voice and the thinking are Sarvam.</h2>
      <div className="tc-relay-stage" key={at}>{SHOWS[at]}<small>Example</small></div>
      <div className="tc-relay-steps">
        {STAGES.map((s, i) => (
          <button key={s.model} type="button" aria-pressed={i === at} style={{ '--tone': s.tone } as React.CSSProperties} onClick={() => (setAt(i), setAuto(false))}>
            <i aria-hidden /><strong>{s.model}</strong><span>{s.does}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
