/** trunkcall inside other AI apps. You plug the elephant's cord into the app you use, and it shows how to connect it. */
import { Check, Copy, Pause, PhoneCall, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { callingHours } from '../shared/core.ts'
import { Cord } from './Cord.tsx'
import { Mascot } from './Elephant.tsx'
import { SiteFooter } from './Footer.tsx'
import { useHealth, type Health } from './health.ts'
import { ISSUES } from './Learn.tsx'
import { Carries, Finds, Moving, Prints, Rings } from './Moves.tsx'
import { Hear } from './Hear.tsx'
import { Paper } from './Paper.tsx'
import { Rise } from './reveal.tsx'
import { recording, SCRIPTS } from './script.ts'
import { current } from './store.ts'
import { hush, say } from './voice.ts'
import { Ascii } from './scenes/Ascii.tsx'
import { Wires } from './scenes/Wires.tsx'
import { SlipRow } from './Slip.tsx'
import { plugIn, ring } from './sounds.ts'
import { PixelElephant, Terminal } from './Terminal.tsx'
import { useClock } from './ui.tsx'

const address = `${location.origin}/mcp`
/** Brings the MCP server and the elephant together. */
const PLUGIN = 'claude plugin install trunkcall-elephant --marketplace Tanishhhq-codes/trunkcall'
interface App { id: string; label: string; how: ReactNode; code: string }
const out = (href: string, label: string) => <a href={href} target="_blank" rel="noreferrer">{label}</a>
const APPS: App[] = [
  { id: 'claude', label: 'Claude', how: <>{out(`https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=trunkcall&connectorUrl=${encodeURIComponent(address)}`, 'Open Claude’s connectors')}. If the form is empty, add a custom connector with this address. Then press Connect and sign in.</>, code: address },
  { id: 'code', label: 'Claude Code', how: 'Run this in your terminal. It adds trunkcall and the elephant that sits above your prompt. Then type /mcp inside Claude Code and sign in.', code: PLUGIN },
  { id: 'codex', label: 'Codex', how: <>Run this in your terminal and the sign-in page opens. If it does not, run <code>codex mcp login trunkcall</code>.</>, code: `codex mcp add trunkcall --url ${address}` },
  { id: 'cursor', label: 'Cursor', how: 'Put this in ~/.cursor/mcp.json. Then find trunkcall in Cursor’s MCP settings and sign in.', code: `{\n  "mcpServers": {\n    "trunkcall": { "url": "${address}" }\n  }\n}` },
  { id: 'other', label: 'Any other', how: 'Give this address to any app that takes a remote MCP server with sign-in.', code: address },
]

function CopyButton({ text, label = 'Copy', main }: { text: string; label?: string; main?: boolean }) {
  const [done, setDone] = useState<'yes' | 'no'>()
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(undefined), 2200); return () => clearTimeout(t) }, [done])
  const copy = () => void (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('none'))).then(() => setDone('yes'), () => setDone('no'))
  return <button type="button" className={`tc-pill tc-copy ${main ? 'is-main' : ''}`} onClick={copy}>{done === 'yes' ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}<span aria-live="polite">{done === 'yes' ? 'Copied' : done === 'no' ? 'Select it to copy' : label}</span></button>
}

/** What a visitor can do at this moment, said plainly. */
function state(h: Health): [open: boolean, words: string] {
  const until = h.until ?? 19, end = `${until - 12} pm`
  if (!h.mcp || h.mcp === 'off') return [false, 'Not open yet. This is how it will work.']
  if (!h.public?.open) return [false, 'You can connect, but calling is closed right now']
  if (!callingHours(new Date(), until)) return [true, 'Open to connect. Phones ring from 10 am in India.']
  return [true, `Open now. Phones ring until ${end} in India.`]
}

function Hero({ health }: { health?: Health }) {
  const [id, setId] = useState('claude'), [plugs, setPlugs] = useState(0), [live, setLive] = useState(false)
  const app = APPS.find((a) => a.id === id)!, now = health ? state(health) : [false, 'Checking the line…'] as const
  const plug = (to: string) => { setId(to); setPlugs((n) => n + 1); plugIn() }
  useEffect(() => {
    if (!plugs) return
    setLive(true)
    const t = setTimeout(() => setLive(false), 1800)
    return () => clearTimeout(t)
  }, [plugs])
  return (
    <section className="tc-mcp" aria-labelledby="mcp-title">
      <Wires burst={plugs} behind=".tc-mcp-elephant canvas" className="tc-mcp-wires" />
      <div className="tc-mcp-in">
        <header>
          <Rise as="h1" id="mcp-title" className="h-t8" lines={['Give your AI', 'a phone.']} />
          <p>Add trunkcall to Claude, Codex or Cursor. Your AI rings real shops and people in India, once you say yes, and tells you what they said.</p>
        </header>
        <div className="tc-mcp-board">
          <div className="tc-mcp-elephant" aria-hidden><Ascii shape="elephant" live={live} level={() => 0} className="tc-ascii" /><i className="tc-mcp-ear" /></div>
          <div className="tc-mcp-side">
            <div className="tc-mcp-jacks" role="group" aria-label="Which AI app do you use?">
              {APPS.map((a) => (
                <button key={a.id} type="button" aria-pressed={a.id === id} onClick={() => plug(a.id)}>
                  <i id={`jack-${a.id}`} data-drop={a.id} className={`tc-jack ${a.id === id ? 'is-live' : ''}`} aria-hidden /><span>{a.label}</span>
                </button>
              ))}
            </div>
            <div className="tc-mcp-panel" key={id}>
              <p>{app.how}</p>
              <div className="tc-mcp-code">{id === 'code' && <PixelElephant />}<pre tabIndex={0} aria-label={`What to paste for ${app.label}`}><code>{app.code}</code></pre></div>
              <CopyButton main text={app.code} label={app.code === address ? 'Copy the address' : app.code.startsWith('{') ? 'Copy the settings' : 'Copy the command'} />
            </div>
            {/* Always here, so that nothing moves away from the plug when the answer comes. */}
            <p className={`tc-open ${now[0] ? 'is-open' : ''}`} role="status"><i aria-hidden />{now[1]}</p>
          </div>
          <Cord from=".tc-mcp-ear" to={`#jack-${id}`} sag={34} onPlug={plug} />
        </div>
      </div>
    </section>
  )
}

/** A silent film of the whole thing, made by scripts/film. It plays only while it is on screen, and stays paused once you pause it. */
function Film() {
  const cut = useState(() => (matchMedia('(max-width: 639px)').matches ? 'tall' : 'wide'))[0]
  const [stopped, setStopped] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches), [seen, setSeen] = useState(false)
  const film = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.25 })
    see.observe(film.current!)
    return () => see.disconnect()
  }, [])
  useEffect(() => {
    if (!seen || stopped) return film.current!.pause()
    // Some phones refuse to start a film by themselves, to save power.
    film.current!.play().catch((e: Error) => e.name === 'NotAllowedError' && setStopped(true))
  }, [seen, stopped])
  return (
    <figure className={`tc-film is-${cut}`}>
      <div>
        <video ref={film} src={`/film/${cut}.mp4`} poster={`/film/${cut}.jpg`} muted loop playsInline preload="none" aria-label="Silent example with made-up shops. Someone connects trunkcall to their AI and asks for the price of a 1TB SSD. They approve the call, a shop answers ₹5,200, in stock, with a three year warranty. Then trunkcall tells Rahul they will be ten minutes late." />
      </div>
      <button type="button" aria-label={stopped ? 'Play the film' : 'Pause the film'} onClick={() => setStopped(!stopped)}>{stopped ? <Play size={20} /> : <Pause size={20} />}</button>
    </figure>
  )
}

/** How far the example has got. It stops at "ask" until you answer. */
const STEPS = ['say', 'find', 'ask', 'ring', 'talk', 'done'] as const
type Step = (typeof STEPS)[number] | 'no'
const LASTS: Partial<Record<Step, number>> = { say: 1500, find: 1700, ring: 2600 }
const TALK = SCRIPTS['Sample Motors']!.lines

function Demo() {
  const [step, setStep] = useState<Step>('say'), [seen, setSeen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const see = new IntersectionObserver(([e]) => e!.isIntersecting && setSeen(true), { threshold: 0.35 })
    see.observe(box.current!)
    return () => see.disconnect()
  }, [])
  useEffect(() => {
    const ms = LASTS[step]
    if (!seen || !ms) return
    const t = setTimeout(() => setStep(STEPS[STEPS.indexOf(step as 'say') + 1]!), ms)
    return () => clearTimeout(t)
  }, [step, seen])
  // The call is a real recording. With the sound off, the same words go by at reading pace.
  const [line, setLine] = useState(0)
  useEffect(() => {
    if (step !== 'talk') return
    let gone = false
    const off = current().settings.voice === 'off'
    void (async () => {
      for (let i = 0; i < TALK.length && !gone; i++) { setLine(i); await say(TALK[i]!.text, off ? 'off' : 'device', 'hinglish', TALK[i]!.who, off ? undefined : recording(TALK[i]!)) }
      if (!gone) setStep('done')
    })()
    return () => { gone = true; hush() }
  }, [step])
  const past = (s: Step) => step === 'no' ? s !== 'ring' && s !== 'talk' && s !== 'done' : STEPS.indexOf(step as 'say') >= STEPS.indexOf(s as 'say')
  const over = step === 'done' || step === 'no'
  return (
    <section className="tc-wrap tc-mcp-demo" aria-labelledby="demo-t">
      <div className="tc-mcp-head"><h2 id="demo-t" className="tc-h2">It asks you before it rings anyone.</h2><p>Try it here and hear the call. The shop is made up, and no phone rings.</p></div>
      <div className="tc-mcp-window" ref={box}>
        <div className="tc-mcp-chat" role="log" aria-label="Example chat">
          <p className="is-you">Ask a bike shop near Andheri what a full service costs, and how long it takes.</p>
          {past('find') && <p className="tc-mcp-tool"><code>find_businesses</code>{step === 'find' ? 'Looking near Andheri…' : 'Found 3 shops with phone numbers'}</p>}
          {past('ask') && (
            <div className="tc-mcp-yes">
              <strong>Ring Sample Motors?</strong>
              <span>It will ask the price, the time and whether they pick the bike up.</span>
              {step === 'ask' ? <div className="tc-row-of"><button type="button" className="tc-pill is-main" onClick={() => (hush(), ring(), setStep('ring'))}>Call now</button><button type="button" className="tc-pill" onClick={() => setStep('no')}>Do not call</button></div>
                : <em>{step === 'no' ? 'You said no' : 'You said yes'}</em>}
            </div>
          )}
          {step === 'no' && <p>Nothing was dialled, and I won’t ask again unless you do.</p>}
          {step === 'done' && <p>A full service is ₹1,200. It takes three hours, and they pick the bike up.</p>}
        </div>
        <div className={`tc-mcp-line is-${step}`} style={{ '--tone': '#ffb91f' } as React.CSSProperties}>
          {step === 'ring' ? <div className="tc-relay-ring" aria-hidden><i /><i /><i /><PhoneCall size={44} /></div>
            : step === 'talk' ? <><span className="tc-wave" aria-hidden>{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 9) * -0.13}s`, height: `${25 + 75 * Math.abs(Math.sin(i * 0.7))}%` }} />)}</span><div className="tc-mcp-talk" aria-live="off"><b>{TALK[line]!.who === 'rova' ? 'trunkcall' : 'Sample Motors'}</b><p key={line}>{TALK[line]!.text}</p></div><button type="button" className="tc-pill" onClick={() => setStep('done')}>Skip to the answer</button></>
              : step === 'done' ? <Paper best className="tc-mcp-slip"><strong>Sample Motors</strong><SlipRow label="Price" value="₹1,200" words="“barah sau rupaye”" sure fresh /><SlipRow label="Time" value="3 hours" words="“Teen ghante mein ho jayega”" sure fresh /><SlipRow label="Pickup" value="Yes" words="“Haan, pickup kar lenge”" sure fresh /></Paper>
                : <><Mascot asleep={step !== 'ask'} className="tc-nap" /><p className="tc-mcp-quiet">{step === 'no' ? 'The line stayed quiet.' : step === 'ask' ? 'Waiting for your yes' : 'No call yet'}</p></>}
          {over && <button type="button" className="tc-pill tc-copy" onClick={() => setStep('ask')}><RotateCcw size={16} aria-hidden />Answer again</button>}
        </div>
      </div>
    </section>
  )
}

const SAY: [words: string, does: string, tool: string, picture: () => ReactNode][] = [
  ['Use trunkcall to call my phone.', 'Rings the number you proved is yours. The best first try: a practice call. Pick a scene and a voice.', 'call_me', Rings],
  ['Find a cycle shop near Andheri and ask what a full service costs.', 'Finds shops with phone numbers, then rings the one you pick with your questions.', 'call_business', Finds],
  ['Call Rahul and tell him I’ll be ten minutes late.', 'Passes on your exact words, or asks one question. Give it his number, and check he is fine with an AI calling.', 'call_person', Carries],
  ['How did the call go?', 'Brings back each answer with the words that prove it. PAKKA is confirmed, MAYBE is not.', 'get_call', Prints],
]

const signIn = (invite: boolean): [string, string][] => [
  [invite ? 'Give your code and number' : 'Give your name and number', `Your app opens a trunkcall page. ${invite ? 'Type your invite code, your' : 'Type your'} name and your Indian mobile number.`],
  ['Prove it is yours', 'Share the number with our Telegram bot and type the code it sends back.'],
  ['Go back and ask', 'Your app is connected for about a month. Start with a call to yourself.'],
]

export function Mcp() {
  const health = useHealth()
  useClock()
  const invite = health?.mcp === 'invite', until = (health?.until ?? 19) - 12
  return (
    <>
      <Hero health={health} />
      <Film />
      <Terminal><div className="tc-cc-get"><code>{PLUGIN}</code><CopyButton main text={PLUGIN} label="Copy the command" /></div></Terminal>
      <section className="tc-wrap tc-mcp-say" aria-labelledby="say-t">
        <h2 id="say-t" className="tc-h2">Then just say it.</h2>
        <ul>{SAY.map(([words, does, tool, Picture]) => (
          <li key={tool} className={`is-${tool}`}>
            <Moving><Picture /></Moving>
            <div><h3>“{words}”</h3><p>{does} <code>{tool}</code></p><div className="tc-row-of"><CopyButton text={words} />{tool === 'call_me' && <Hear src="/voice/meet-simran.mp3" label="Hear who calls" />}{tool === 'call_business' && <Hear src="/voice/sample-0.mp3" label="Hear how it asks" />}</div></div>
          </li>
        ))}</ul>
      </section>
      <Demo />
      <section className="tc-wrap tc-mcp-once" aria-labelledby="once-t">
        <h2 id="once-t" className="tc-h2">Sign in once.</h2>
        <ol>{signIn(invite).map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}</ol>
        {invite && <p className="tc-mcp-fine">This is an invited test for now. To ask for a code, {out(ISSUES, 'open an issue on GitHub')}. Issues are public, so leave out your phone number.</p>}
      </section>
      <section className="tc-wrap tc-mcp-rules" aria-labelledby="rules-t">
        <h2 id="rules-t" className="tc-h2">What it won’t do.</h2>
        <ul>
          {([
            ['Ring without your yes.', 'You see the number and the words first. If you set your app to approve by itself, that yes is no longer yours.'],
            ['Pretend to be human.', 'Every call opens by saying that an AI is calling, and for whom.'],
            ['Book, order or pay.', 'It asks questions and passes on messages. The decision stays with you.'],
            ['Ring at all hours.', `Indian numbers only, 10 am to ${until} pm there, up to five calls a day each. Everyone shares one daily limit.`],
            ['Keep your number long.', <>Your name and number go after 30 days without use. <a href="#/privacy">Read what it keeps</a>.</>],
          ] as [string, ReactNode][]).map(([never, why]) => <li key={never}><h3><span>{never}</span></h3><div><p>{why}</p>{never.startsWith('Pretend') && <Hear src="/voice/sample-0.mp3" label="Hear the first sentence" />}</div></li>)}
        </ul>
      </section>
      <SiteFooter />
    </>
  )
}
