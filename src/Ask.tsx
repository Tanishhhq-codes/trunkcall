/** The chat inside the phone on Try it. It finds shops near you, or takes a friend's number, and asks before it rings anyone. */
import { ChevronLeft, LocateFixed, Mic, Send, Square } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { BASICS, dialable, openingLine, type Plan, type Question } from '../shared/core.ts'
import { callVoice, spokenBy, voiceOf } from '../shared/voices.ts'
import { whichShop } from '../shared/pick.ts'
import { getHealth, useHealth } from './health.ts'
import { ask, current, setSettings, today } from './store.ts'
import { post, useRecorder } from './voice.ts'

interface Found { id: string; name: string; phone: string; address: string; km?: number; map: string; rating?: number; ticket?: string }
interface Draft { kind: 'shop' | 'person'; what: string; search: string; questions: Question[]; to: string; phone: string; ticket?: string; text: string; /** The visitor's own phone: they play the shop. */ self?: boolean }
type Step = 'start' | 'where' | 'pick' | 'who' | 'number' | 'text' | 'name' | 'confirm' | 'mine' | 'otp' | 'calling'
interface Turn { me?: boolean; body: ReactNode }

const BLANK: Draft = { kind: 'shop', what: '', search: '', questions: [], to: '', phone: '', text: '' }
const PEOPLE = /\b(friend|mom|mum|mummy|dad|papa|brother|sister|wife|husband|dost|yaar|bhaiya|didi|uncle|aunty)\b/i
const HINT: Partial<Record<Step, string>> = { where: 'Your area and city', pick: 'Or say its number', who: 'Their name', number: '10 digit mobile number', text: 'What should I tell them?', name: 'Your name', mine: 'Your own mobile number', otp: 'Your 6 digit code' }

export function Typing({ label, placeholder, busy, onSend }: { label: string; placeholder: string; busy: boolean; onSend: (t: string) => Promise<boolean> | boolean }) {
  const [text, setText] = useState('')
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    const was = text
    setText('')
    if (!(await onSend(was))) setText(was)
  }
  return <form className="tc-type" onSubmit={send}><input aria-label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} /><button aria-label="Send" disabled={busy || !text.trim()}><Send size={17} /></button></form>
}

export function Ask({ first, onPractise, onHome }: { first: string; onPractise: (what: string, questions: Question[]) => void; onHome: () => void }) {
  const h = useHealth()
  const [turns, setTurns] = useState<Turn[]>([])
  const [step, setStep] = useState<Step>('start')
  const [busy, setBusy] = useState(false)
  const d = useRef<Draft>(BLANK)
  const shops = useRef<Found[]>([])
  const mine = useRef({ mine: '', otp: '' })
  /** What a yes does. Unset while real calling is closed. */
  const go = useRef<() => void>(undefined)
  const alive = useRef(true)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => (alive.current = true, () => void (alive.current = false)), [])
  useEffect(() => void end.current?.parentElement?.scrollTo({ top: 1e6, behavior: 'smooth' }), [turns.length, busy])

  const add = (t: Turn) => setTurns((all) => [...all, t])
  const bot = (body: ReactNode) => add({ body })
  const to = (s: Step, body: ReactNode) => (setStep(s), bot(body))
  const run = async (f: () => Promise<void>) => { setBusy(true); await f().catch((e) => bot((e as Error).message)); setBusy(false) }
  const owner = !!current().settings.code && !!h?.calls

  const search = (where: { near: string } | { at: [number, number] }) => run(async () => {
    const got = await post<{ places: Found[]; around: string }>('places', { what: d.current.search || d.current.what, ...where, km: 8 })
    const mine = 'at' in where
    // Shops with a number come first, so nobody has to look one up.
    shops.current = got.places.slice(0, 6)
    if (!mine && got.places.length) setSettings({ place: where.near })
    if (!shops.current.length) return to('where', `I found nothing for ${d.current.what} near ${got.around}. Try a bigger area name.`)
    to('pick', <>
      <p>{`Here is what I found near ${got.around}, with their numbers. Which one should I call?`}</p>
      <ol className="tc-found">{shops.current.map((s, i) => (
        <li key={s.id}>
          <button type="button" disabled={!dialable(s.phone)} onClick={() => pick(i)}><b>{i + 1}</b><span><strong>{s.name}</strong><small>{[mine && s.km != null && `${s.km} km`, s.rating && `${s.rating}★`, s.phone || 'no number listed'].filter(Boolean).join(' · ')}</small><small>{s.address}</small></span></button>
          {s.map && <a href={s.map} target="_blank" rel="noreferrer">Map</a>}
        </li>
      ))}</ol>
    </>)
  })
  const locate = () => {
    if (!navigator.geolocation) return bot('This browser cannot share a location. Type your area.')
    add({ me: true, body: 'Use my location' })
    setBusy(true)
    navigator.geolocation.getCurrentPosition((p) => void search({ at: [p.coords.latitude, p.coords.longitude] }), (e) => (setBusy(false), bot(e.code === 1 ? 'Your browser is blocking my location request. Allow it from the icon beside the web address, or type your area.' : 'Your device could not find where it is. Type your area and city instead.')), { timeout: 20_000, maximumAge: 600_000 })
  }
  function pick(i: number, typed = false) {
    const s = shops.current[i]!
    if (!typed) add({ me: true, body: s.name })
    d.current = { ...d.current, to: s.name, phone: s.phone, ticket: s.ticket }
    if (!dialable(s.phone)) return to('pick', `${s.name} has no number I can ring. Pick another one.`)
    ready()
  }
  /** Asks for whatever is still missing, then shows exactly what will be said. */
  const ready = async () => {
    const j = d.current
    if (!current().settings.name.trim()) return to('name', 'What is your name? The call says who it is for.')
    if (j.self && !j.phone) return to('number', 'What is your mobile number? It rings only after you prove it is yours.')
    if (j.kind === 'person' && !j.phone) return to('number', `What is ${j.to}’s mobile number?`)
    if (j.kind === 'person' && !j.text) return to('text', `What should I tell ${j.to}?`)
    const { name, lang } = current().settings
    const { speaker } = current().settings, voice = callVoice(speaker, h?.voices?.[j.kind])
    const opening = spokenBy(voice, j.kind === 'shop' ? openingLine(j, lang, name, j.to)
      : lang === 'en' ? `Hi, I'm an AI assistant calling for ${name}. Can I give you a message from them?` : `Namaste, main ek AI assistant hoon, ${name} ki taraf se call kar raha hoon. Kya main unka ek message de sakta hoon?`)
    const allowed = (x = h) => (j.kind === 'shop' && !j.self ? x?.public?.shops : x?.public?.people)
    // What the page learned when it opened may be old, so ask again before saying no.
    const can = owner || allowed() || allowed(await getHealth())
    go.current = can ? () => (!owner && j.self ? prove(j.phone) : !owner && j.kind === 'person' ? to('mine', 'First, your own mobile number. I check it with a code, so no one can call people anonymously.') : void ring()) : undefined
    to('confirm', <>
      <p>{`I will ring ${j.to} on ${j.phone} and say:`}</p>
      <blockquote>{opening}</blockquote>
      {j.self && <p>You play the shopkeeper. Make up the answers.</p>}
      <p>{j.kind === 'shop' ? `Then I ask about: ${j.questions.map((q) => q.label.toLowerCase()).join(', ')}.` : `Your message: “${j.text}”`}</p>
      {can && current().settings.tongue && <p>{`Real calls are in Hindi or English for now. This one starts in ${lang === 'en' ? 'English' : 'Hindi'}.`}</p>}
      {can && voice.id !== speaker && <p>{`${voiceOf(speaker).name} is for practice calls only right now. This call uses ${voice.name}’s voice.`}</p>}
      {!can && <p>{shut()}</p>}
      <div className="tc-row-of">
        {can && <button type="button" className="tc-pill is-main" onClick={() => go.current?.()}>Yes, call now</button>}
        {j.kind === 'shop' ? <button type="button" className="tc-pill" onClick={() => onPractise(j.what, j.questions)}>Practise it first</button>
          : !can && <><a className="tc-pill" href={`tel:${dialable(j.phone)}`}>Call them yourself</a><a className="tc-pill" href={`https://wa.me/${dialable(j.phone)!.slice(1)}?text=${encodeURIComponent(j.text)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a></>}
        <button type="button" className="tc-pill" onClick={reset}>Cancel</button>
      </div>
    </>)
  }
  /** Gets a code to the visitor, so that they can show a number is theirs. */
  const prove = (number: string) => void run(async () => {
    const { bot: at } = await post<{ bot?: string }>('public/code', { mine: number })
    mine.current.mine = number
    to('otp', at ? <><p>Share this same number with my Telegram bot. It gives you a code to type here.</p><a className="tc-pill is-main" href={at} target="_blank" rel="noreferrer">Get my code on Telegram</a></> : 'I texted you a code. Type it here.')
  })
  const shut = () => d.current.self ? 'I cannot ring your own phone yet. You can practise this call here instead.' : d.current.kind === 'person' ? 'I can ring shops, but not friends or family yet. You can call or message them yourself.' : 'Real calling is closed right now, so I will not ring. You can practise this call instead.'
  const reset = () => { d.current = BLANK; to('start', 'Cancelled. Nothing was rung. What next?') }
  const ring = () => run(async () => {
    const j = d.current, { name, lang, code, speaker } = current().settings
    setStep('calling')
    const call = await post<{ id: string; watch: string }>('public/ring', { ...j, name, lang, voice: speaker, ...mine.current, ...(owner && { code }) }).catch((e) => void bot((e as Error).message))
    // The plan is shown again, so a second try is a second yes.
    if (!call) return ready()
    bot(`Ringing ${j.to} now. I will write here what they say, about a minute after the call ends.`)
    void follow(call, j.to)
  })
  const follow = async (call: { id: string; watch: string }, who: string) => {
    for (let i = 0; i < 90 && alive.current; i++) {
      await new Promise((r) => setTimeout(r, 8000))
      const r = await post<{ state: string; say?: string; lines?: { who: string; text: string }[]; facts?: { label: string; value?: string | number; quote?: string }[] }>('public/watch', call).catch(() => undefined)
      if (!r || r.state === 'calling') continue
      return to('start', r.state !== 'ended' ? (r.state === 'no_answer' ? `${who} did not pick up.` : r.state === 'refused' ? `${who} did not want the call.` : 'The call did not go through.') : <>
        <p>{r.say ?? `Here is what ${who} said.`}</p>
        {r.facts && <ul>{r.facts.map((f) => <li key={f.label}><strong>{f.label}:</strong> {f.value ?? 'not said'}{f.quote && ` (“${f.quote}”)`}</li>)}</ul>}
        <details><summary>The whole call</summary>{r.lines?.map((l, i) => <p key={i}>{`${l.who === 'shop' ? who : 'trunkcall'}: ${l.text}`}</p>)}</details>
      </>)
    }
    if (alive.current) to('start', 'I could not get the result of that call.')
  }

  const understand = async (said: string) => {
    if (/^call my (own )?(phone|number)$/i.test(said)) return (d.current = { ...BLANK, self: true, what: 'bike servicing', questions: ask(BASICS), to: 'Sharma Store (you)' }, ready())
    if (/^call a business$/i.test(said)) return to('start', 'What do you need, and where? For example: bike servicing in Jaipur.')
    if (/call (a |my )?(friend|family)( or family)?$/i.test(said)) return (d.current = { ...BLANK, kind: 'person' }, to('who', 'Sure. Who should I call?'))
    const p = await post<Plan & { message?: { to: string; text: string } | null; search?: string }>('plan', { text: said, today: today(), currency: 'INR', notes: [] })
    if (p.message) return (d.current = { ...BLANK, kind: 'person', to: p.message.to, text: p.message.text }, ready())
    const known = PEOPLE.exec(said)
    if (!p.job && known) return (d.current = { ...BLANK, kind: 'person', to: known[0] }, ready())
    if (!p.job) return to('start', 'Tell me what you need from a shop, or who to call and what to say.')
    const questions = ask(p.job.questions.length ? p.job.questions : BASICS)
    d.current = { ...BLANK, what: p.job.what, search: p.job.business && !p.job.business.phone ? p.job.business.name : p.search ?? '', questions, to: p.job.business?.name ?? '', phone: p.job.business?.phone ?? '' }
    if (p.job.business && dialable(p.job.business.phone)) return ready()
    if (p.job.place) return search({ near: p.job.place })
    to('where', <><p>{`Looking for ${p.job.business?.name ?? p.job.what}. Where are you?`}</p><button type="button" className="tc-pill is-main tc-locate" onClick={locate}><LocateFixed size={18} />Use my location</button>{current().settings.place && <button type="button" className="tc-pill" onClick={() => send(current().settings.place)}>{current().settings.place}</button>}</>)
  }
  const send = (raw: string) => {
    const said = raw.trim()
    if (!said || busy || step === 'calling') return
    add({ me: true, body: step === 'otp' ? '••••' : said })
    const j = d.current
    if (step === 'where') return void search({ near: said })
    if (step === 'pick' || (shops.current.length && step !== 'confirm' && step === 'start' && whichShop(said, shops.current.map((s) => s.name)).length)) {
      const at = whichShop(said, shops.current.map((s) => s.name))
      if (at.length === 1) return pick(at[0]!, true)
      if (at.length) return bot(`Which one: ${at.map((i) => `${i + 1}, ${shops.current[i]!.name}`).join(' or ')}?`)
      if (/^\d+$/.test(said)) return bot(`Pick a number from 1 to ${shops.current.length}.`)
    }
    if (step === 'confirm') {
      if (/^(no|nahi|nahin|cancel|stop|mat karo|rehne do)\b/i.test(said)) return reset()
      if (/^(yes|yeah|haan|han|ha|ji|ok|okay|sure|call|go ahead|kar ?do)( (ji|now|please|call|karo|kar|do|it|them))*[.!]*$/i.test(said)) return go.current ? go.current() : bot(shut())
    }
    if (step === 'who') return (d.current = { ...j, to: said.slice(0, 40) }, ready())
    if (step === 'number') return dialable(said) ? (d.current = { ...j, phone: dialable(said)! }, ready()) : bot('I need a full 10 digit Indian mobile number.')
    if (step === 'text') return (d.current = { ...j, text: said.slice(0, 240) }, ready())
    if (step === 'name') return (setSettings({ name: said.slice(0, 30) }), ready())
    if (step === 'mine') return prove(said)
    if (step === 'otp') return (mine.current.otp = said, void ring())
    void run(() => understand(said))
  }
  const rec = useRecorder((t) => send(t), (m) => bot(m), true)
  const began = useRef(false)
  useEffect(() => { if (!began.current) (began.current = true), send(first) }, [])
  const on = rec.state === 'recording', wait = busy || step === 'calling'
  return (
    <div className="tc-app is-call is-chat">
      <div className="tc-chat" role="log" aria-label="Chat with trunkcall">
        {/* Only the newest message can be tapped: an old "Yes" must never ring a newer number. */}
        {turns.map((t, i) => <div key={i} className={`tc-turn ${t.me ? 'is-you' : ''}`} inert={i < turns.length - 1 || busy}>{t.body}</div>)}
        {busy && <div className="tc-turn" aria-label="Thinking">…</div>}
        <div ref={end} />
      </div>
      <Typing label="Message" placeholder={HINT[step] ?? 'Ask for a shop or a person'} busy={wait} onSend={(t) => (rec.cancel(), send(t), true)} />
      <div className="tc-keys">
        <button type="button" className="tc-key" aria-label="Back" disabled={wait} onClick={() => (rec.cancel(), onHome())}><ChevronLeft /></button>
        <button type="button" className={`tc-key is-mic ${on ? 'is-on' : ''}`} disabled={wait || rec.state === 'writing'} aria-label={on ? 'Done talking' : 'Talk'} onClick={() => void rec.toggle()}>{on ? <Square /> : <Mic />}</button>
        <span className="tc-key-gap" aria-hidden />
      </div>
    </div>
  )
}
