/** One example request followed through the six Sarvam products. Scrolling carries it from one to the next. */
import { useEffect, useRef, useState } from 'react'
import { Hear, Voices } from './Hear.tsx'
import { onScroll, through } from './reveal.tsx'

const STAGES = [['Saaras', 'hears you'], ['Mayura', 'speaks their language'], ['Sarvam 105B', 'works out what to ask'], ['Voice Agents', 'rings the shop'], ['Bulbul', 'speaks like a person'], ['Prism', 'checks they meant it']] as const
const Words = ({ text }: { text: string }) => <p className="h-say">{text.split(' ').map((w, i) => <span key={i} style={{ animationDelay: `${i * 0.05}s` }}>{`${w} `}</span>)}</p>
const Wave = ({ n = 44 }: { n?: number }) => <span className="h-wave" aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 9) * -0.13}s`, height: `${18 + 82 * Math.abs(Math.sin(i * 0.7) * Math.sin(i * 0.23 + 0.6))}%` }} />)}</span>
const List = ({ of, script }: { of: [string, string][]; script?: boolean }) => <dl className={`h-pairs ${script ? 'is-script' : ''}`}>{of.map(([k, v], i) => <div key={k} style={{ animationDelay: `${i * 0.09}s` }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
const SHOWS = [
  <><Wave /><Words text="Bhai, bike servicing kitne ki hogi, aaj ho jayegi?" /></>,
  <List script of={[['தமிழ்', 'Final price எவ்ளோ?'], ['বাংলা', 'Final price-টা কত?'], ['मराठी', 'Final price किती?']]} />,
  <List of={[['Price', 'final price kitna hoga'], ['Today', 'aaj ho jayega kya'], ['Time', 'kitna time lagega']]} />,
  <><div className="h-ring" aria-hidden><i /><i /><i /><b /></div><Words text="Sharma Auto is ringing" /></>,
  <><Words text="“Namaste, main ek AI assistant bol rahi hoon…”" /><Voices /></>,
  <dl className="h-odds">{([['“Barah sau, final.”', 97], ['“Dekhte hain, hazaar ke aaspaas.”', 4]] as const).map(([k, v], i) => <div key={k}><dt>{k}</dt><dd style={{ '--w': `${v}%`, animationDelay: `${i * 0.15}s` } as React.CSSProperties}><i /><span>{`${v}% firm`}</span></dd></div>)}</dl>,
]

export function Relay() {
  const [at, setAt] = useState(0)
  const box = useRef<HTMLElement>(null)
  useEffect(() => onScroll(() => box.current && setAt(Math.min(STAGES.length - 1, Math.floor(through(box.current) * STAGES.length)))), [])
  const to = (i: number) => { const el = box.current!; scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * ((i + 0.5) / STAGES.length), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
  return (
    <section id="sarvam" ref={box} aria-labelledby="sarvam-t" className="h-relay">
      <div className="h-relay-in h-grid">
        <h2 id="sarvam-t" className="h-t4">The voice and the thinking are Sarvam.</h2>
        <ol className="h-models">
          {STAGES.map(([model, does], i) => <li key={model}><button type="button" aria-pressed={i === at} onClick={() => to(i)}><strong>{model}</strong><span>{does}</span></button></li>)}
        </ol>
        <div className="h-show" key={at}>{SHOWS[at]}<small>Example</small>{at === 3 && <Hear src="/voice/sample-0.mp3" label="Hear it introduce itself" />}{at === 5 && <Hear src="/voice/sample-1.mp3" label="Hear a firm answer" />}</div>
      </div>
      <span data-wire className="h-mark is-relay" />
    </section>
  )
}
