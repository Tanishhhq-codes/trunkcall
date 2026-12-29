/** The chat inside the phone on Try it. It finds shops near you, or takes a friend's number, and asks before it rings anyone. */
import { ChevronLeft, LocateFixed, Mic, Send, Square } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { BASICS, dialable, openingLine, type Plan, type Question } from '../shared/core.ts'
import { callVoice, spokenBy, voiceOf } from '../shared/voices.ts'
import { isThem, nextOf, numberIn } from '../shared/next.ts'
import { matches } from '../shared/person.ts'
import { whichShop } from '../shared/pick.ts'
import { getHealth, useHealth } from './health.ts'
import { ask, current, id, saveContact, setSettings, today } from './store.ts'
import { Typed } from './Typed.tsx'
import { post, useRecorder } from './voice.ts'

interface Found { id: string; name: string; phone: string; address: string; km?: number; map: string; rating?: number; ticket?: string }
interface Draft { kind: 'shop' | 'person'; what: string; search: string; questions: Question[]; to: string; phone: string; ticket?: string; text: string; /** The visitor's own phone: they play the shop. */ self?: boolean }
type Step = 'start' | 'where' | 'pick' | 'who' | 'number' | 'text' | 'name' | 'confirm' | 'mine' | 'otp' | 'calling'
interface Turn { me?: boolean; body: ReactNode }

const BLANK: Draft = { kind: 'shop', what: '', search: '', questions: [], to: '', phone: '', text: '' }
const PEOPLE = /\b(friend|mom|mum|mummy|dad|papa|brother|sister|wife|husband|dost|yaar|bhaiya|didi|uncle|aunty)\b/i
const HINT: Partial<Record<Step, string>> = { where: 'Your area and city', pick: 'Or say its number', who: 'Their name', number: '10 digit mobile number', text: 'What should I tell them?', name: 'Your name', mine: 'Your own mobile number', otp: 'Your 6 digit code' }

const YES = /^(yes|yeah|haan|han|ha|ji|ok|okay|sure|call|go ahead|kar ?do)( (ji|now|please|call|karo|kar|do|it|them))*[.!]*$/i
const HELP = 'I can ring a shop and ask its price, or pass a message to someone you know. Try “bike servicing near me”, “call Mom and tell her I’ll be late”, or “call my phone”. After a call you can say “try again”, “change the message” or “what did they say”.'
/** A question in the middle of a step, not the answer to it. */
const QUESTION = /\?\s*$|^(why|who|what|how|when|where|which|is|are|does|do|can|should|kyu|kyun|kyon|kya|kaun|kaise|kitn[aei])\b/i
/** "Bhai, tu robot hai kya?" speaks to the app. It is not a message for a brother. */
const toMe = (said: string, who = '') => (/(?<!\p{L})(robot|bot|ai|insaan|human|machine)(?!\p{L})/iu.test(said) && /(?<!\p{L})(tu|tum|aap|you|u)(?!\p{L})/iu.test(said) && !/(?<!\p{L})(call|ring|tell|ko|bol ?do)(?!\p{L})/iu.test(said))
  || (/^(bhai|bhaiya|bro|yaar|dost|dude|boss|sir|ji|man|trunk ?call)$/i.test(who.trim()) && !/(?<!\p{L})(call|ring|phone|tell|ask|remind|inform|message|ko|se)(?!\p{L})/iu.test(said))
const SMALL = /^(how are (you|u)|how('?s| is) it going|what'?s up|sup|yo|good (morning|afternoon|evening)|kaise ho|kya haal( hai)?|who (are|r|made|built) (you|u|this)|are (you|u) (an? )?(ai|bot|robot|human|real).*|(what|which) (ai|model|llm).*|bye|good ?night|lol|haha+|nice|cool|wow|great|tell me a joke)[\s?!.]*$/i
/** Kept until the page is closed, so that going back does not forget the last call or who was proven. Numbers are kept for longer, in contacts and settings. */
const kept: { last?: Draft; heard?: ReactNode; /** The same result in plain words, for the AI to talk about. */ result?: string; /** The last call was not answered, so a plain yes means again. */ offered?: boolean; /** The number being corrected, so that its contact is changed and not added twice. */ was: string; proof: string } = { was: '', proof: '' }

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
  const near = useRef(false)
  /** What a yes does. Unset while real calling is closed. */
  const go = useRef<() => void>(undefined)
  const alive = useRef(true)
  /** Ends the wait for a phone line. Set only while waiting. */
  const stopWaiting = useRef<() => void>(undefined)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => (alive.current = true, () => void (alive.current = false)), [])
  /** Shows the newest message from its first line, even when it is taller than the phone. */
  const keepUp = (behavior: ScrollBehavior = 'instant') => {
    const box = end.current?.parentElement, last = end.current?.previousElementSibling as HTMLElement | null
    if (box && last) box.scrollTo({ top: Math.min(box.scrollHeight, box.scrollTop + (last.getBoundingClientRect().top - box.getBoundingClientRect().top) / (box.getBoundingClientRect().height / box.offsetHeight || 1) - 8), behavior })
  }
  useEffect(() => keepUp('smooth'), [turns.length, busy])

  /** The words of the chat, for the AI. Cards are noted by what they show. */
  const log = useRef<{ me?: boolean; text: string }[]>([])
  const note = (text: string, me?: boolean) => void (log.current = [...log.current, { me, text }].slice(-8))
  const add = (t: Turn) => (typeof t.body === 'string' && note(t.body, t.me), setTurns((all) => [...all, t]))
  const bot = (body: ReactNode) => add({ body })
  const to = (s: Step, body: ReactNode) => (setStep(s), bot(body))
  const run = async (f: () => Promise<void>) => { setBusy(true); await f().catch((e) => bot((e as Error).message)); setBusy(false) }
  /** What is on the screen now, in words. Phone numbers stay out of it. */
  const scene = () => {
    const best = (score: (s: Found) => number | undefined) => { const all = shops.current.filter((s) => score(s) != null), top = Math.max(...all.map((s) => score(s)!)); return all.length > 1 ? all.filter((s) => score(s) === top).map((s) => s.name).join(' and ') : '' }
    const rated = best((s) => s.rating), nearest = near.current && best((s) => s.km == null ? undefined : -s.km)
    const j = d.current, want: Partial<Record<Step, string>> = { where: 'Waiting for their area and city.', pick: 'Waiting for them to pick a shop from the list.', who: 'Waiting for the name of the person to call.', number: 'Waiting for the mobile number to call.', name: 'Waiting for their name, which the call says it is for.', mine: 'Waiting for their own mobile number, to send the free code.', confirm: go.current ? 'The plan of the call is shown. Waiting for "Yes, call now", or cancel.' : 'The plan is shown, but real calls are closed, so they can only practise it.' }
    return [step === 'pick' || (step === 'start' && shops.current.length) ? `Shops found: ${shops.current.map((s, i) => `${i + 1}. ${s.name}${near.current && s.km != null ? `, ${s.km} km away` : ''}${s.rating ? `, rated ${s.rating}` : ''}${dialable(s.phone) ? '' : ', no number'}`).join('; ')}.${rated ? ` Best rated: ${rated}.` : ''}${nearest ? ` Nearest: ${nearest}.` : ''}` : '',
      step !== 'start' && (j.what ? `They want to ask about ${j.what}${j.questions.length ? ` (${j.questions.map((q) => q.label.toLowerCase()).join(', ')})` : ''}${j.to ? ` at ${j.to}` : ''}.` : j.to ? `They want to send ${j.to} a message${j.text ? `: “${j.text}”` : ''}.` : ''),
      step === 'start' && kept.result, want[step] ?? 'Nothing is waiting.'].filter(Boolean).join(' ')
  }
  /** The AI's own words, or nothing when it is slow, over its limit or not sure of its facts. The fixed line is used then. */
  const talk = async (said: string) => {
    const before = log.current.slice(0, -1)
    return Promise.race([post<{ say: string; request: boolean }>('chat', { text: said, before, now: scene() }), new Promise<undefined>((r) => setTimeout(r, 9000))]).catch(() => undefined)
  }
  /** Answers a remark, then shows again whatever was waiting. Anything that is really a new request is handled as one. */
  const chatOr = (said: string, fixed: string | (() => Promise<unknown> | void)) => run(async () => {
    const r = await talk(said)
    if (!alive.current) return
    if (r?.request && step !== 'start') return void (await understand(said))
    if (r?.say) {
      if (step === 'pick') return list(r.say)
      bot(r.say)
      if (step === 'confirm') await ready()
      return
    }
    if (typeof fixed === 'string') bot(fixed)
    else await fixed()
  })
  const owner = !!current().settings.code && !!h?.calls

  const search = (where: { near: string } | { at: [number, number] }) => run(async () => {
    const got = await post<{ places: Found[]; around: string }>('places', { what: d.current.search || d.current.what, ...where, km: 8 })
    const mine = 'at' in where
    // Shops with a number come first, so nobody has to look one up.
    shops.current = got.places.slice(0, 6)
    near.current = mine
    if (!mine && got.places.length) setSettings({ place: where.near })
    if (!shops.current.length) return to('where', `I found nothing for ${d.current.what} near ${got.around}. Try a bigger area name.`)
    list(`Here is what I found near ${got.around}, with their numbers. Which one should I call?`)
  })
  const list = (lead: string) => (note(lead), to('pick', <>
      <p><Typed text={lead} onGrow={() => keepUp()} /></p>
      <ol className="tc-found">{shops.current.map((s, i) => (
        <li key={s.id}>
          <button type="button" disabled={!dialable(s.phone)} onClick={() => pick(i)}><b>{i + 1}</b><span><strong>{s.name}</strong><small>{[near.current && s.km != null && `${s.km} km`, s.rating && `${s.rating}★`, s.phone || 'no number listed'].filter(Boolean).join(' · ')}</small><small>{s.address}</small></span></button>
          {s.map && <a href={s.map} target="_blank" rel="noreferrer">Map</a>}
        </li>
      ))}</ol>
    </>))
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
    let can = owner || allowed()
    if (!can) {
      // Nothing typed meanwhile may slip in before the plan is shown.
      setBusy(true)
      can = allowed(await getHealth())
      setBusy(false)
    }
    const proven = !!kept.proof && (!j.self || current().settings.mine === j.phone)
    kept.last = j
    note(`Here is the plan: I ring ${j.to} ${j.kind === 'shop' ? `about ${j.what}` : 'with your message'}. Shall I?`)
    const saved = j.kind === 'person' && remember(j.to, j.phone)
    go.current = can ? () => (owner || proven ? void ring() : j.self ? prove(j.phone) : current().settings.mine ? prove(current().settings.mine) : to('mine', 'First, your own mobile number. I check it with a free code, so nobody can prank people from behind this site. It is only needed once a day.')) : undefined
    to('confirm', <>
      <p>{`I will ring ${j.to} on ${j.phone} and say:`}</p>
      <blockquote>{opening}</blockquote>
      {j.self && <p>You play the shopkeeper. Make up the answers.</p>}
      <p>{j.kind === 'shop' ? `Then I ask about: ${j.questions.map((q) => q.label.toLowerCase()).join(', ')}.` : `Your message: “${j.text}”`}</p>
      {can && current().settings.tongue && <p>{`Real calls are in Hindi or English for now. This one starts in ${lang === 'en' ? 'English' : 'Hindi'}.`}</p>}
      {can && voice.id !== speaker && <p>{`${voiceOf(speaker).name} is for practice calls only right now. This call uses ${voice.name}’s voice.`}</p>}
      {saved && <p>I saved this number under <a href="#/people">People</a>, in this browser only. Next time, just say the name.</p>}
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
    setSettings({ mine: number })
    kept.proof = ''
    to('otp', at ? <><p>{`Share ${number} with my Telegram bot. It gives you a code to type here. Not your number? Say “wrong number”.`}</p><a className="tc-pill is-main" href={at} target="_blank" rel="noreferrer">Get my code on Telegram</a></> : 'I texted you a code. Type it here.')
  })
  const shut = () => d.current.self ? 'I cannot ring your own phone yet. You can practise this call here instead.' : d.current.kind === 'person' ? 'I can ring shops, but not friends or family yet. You can call or message them yourself.' : 'Real calling is closed right now, so I will not ring. You can practise this call instead.'
  const reset = () => { d.current = BLANK; kept.offered = false; kept.was = ''; to('start', 'Cancelled. Nothing was rung. What next?') }
  const ring = () => run(async () => {
    const j = d.current, { name, lang, code, speaker } = current().settings
    setStep('calling')
    kept.offered = false
    const dial = () => post<{ id: string; watch: string; busy?: undefined } | { busy: true }>('public/ring', { ...j, name, lang, voice: speaker, mine: current().settings.mine, proof: kept.proof, ...(owner && { code }) }).catch((e: Error) => {
      // Proof lasts one day.
      if (/code is not right/.test(e.message)) kept.proof = ''
      bot(e.message)
    })
    let call = await dial()
    if (call?.busy) {
      let stopped = false
      bot(<><p>{`All the phone lines are busy with other people’s calls. I will ring ${j.to} as soon as one is free. Keep this page open.`}</p><button type="button" className="tc-pill" onClick={() => stopWaiting.current?.()}>Stop waiting</button></>)
      setBusy(false)
      for (const from = Date.now(); call?.busy; ) {
        // Not everyone asks at the same moment.
        await new Promise<void>((r) => { const t = setTimeout(r, 4000 + Math.random() * 3000); stopWaiting.current = () => (clearTimeout(t), (stopped = true), r()) })
        if (!alive.current) return
        if (stopped) return reset()
        if (Date.now() - from > 600_000) return (bot('The lines stayed busy for ten minutes, so I stopped. Nothing was rung.'), ready())
        const { free } = await fetch('/api/public/lines').then((r) => r.json()).catch(() => ({ free: false }))
        if (!alive.current) return
        if (stopped) return reset()
        if (free) call = await dial()
      }
    }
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
      kept.offered = r.state === 'no_answer' || r.state === 'failed'
      kept.result = `Last call, to ${who}: ${r.state !== 'ended' ? (r.state === 'no_answer' ? 'nobody picked up' : r.state === 'refused' ? 'they did not want the call' : 'it did not go through') : r.facts?.map((f) => `${f.label}: ${f.value ?? 'not said'}${f.quote ? ` (they said “${f.quote}”)` : ''}`).join('; ') || r.say || 'finished'}.`
      kept.heard = r.state !== 'ended' ? <p>{r.state === 'no_answer' ? `${who} did not pick up.` : r.state === 'refused' ? `${who} did not want the call.` : 'The call did not go through.'}</p> : <>
        <p>{r.say ?? `Here is what ${who} said.`}</p>
        {r.facts && <ul>{r.facts.map((f) => <li key={f.label}><strong>{f.label}:</strong> {f.value ?? 'not said'}{f.quote && ` (“${f.quote}”)`}</li>)}</ul>}
        <details><summary>The whole call</summary>{r.lines?.map((l, i) => <p key={i}>{`${l.who === 'shop' ? who : 'trunkcall'}: ${l.text}`}</p>)}</details>
      </>
      return to('start', <>{kept.heard}{r.state !== 'refused' && after()}</>)
    }
    if (alive.current) to('start', 'I could not get the result of that call.')
  }

  /** What can be done next with the last call. */
  const after = () => <div className="tc-row-of">
    {kept.offered && <button type="button" className="tc-pill is-main" onClick={again}>Call again</button>}
    {kept.last?.kind === 'person' && <button type="button" className="tc-pill" onClick={newText}>{kept.offered ? 'Change the message' : 'Send another message'}</button>}
    {kept.last?.kind === 'shop' && shops.current.length > 1 && <button type="button" className="tc-pill" onClick={other}>Call another shop</button>}
  </div>
  // Each of these shows the plan again, so nothing rings without a new yes.
  const again = () => (d.current = kept.last!, void ready())
  const newText = () => (d.current = { ...kept.last!, text: '' }, void ready())
  const other = () => (d.current = { ...kept.last!, to: '', phone: '', ticket: undefined }, list('Which one should I call instead?'))
  /** Saves a number given here to contacts. True when it is new. */
  const remember = (name: string, phone: string) => {
    const all = current().contacts, same = (n: string) => all.find((c) => dialable(c.phone) === n), old = kept.was ? same(kept.was) : undefined
    kept.was = ''
    if (same(phone)) return false
    saveContact(old ? { ...old, phone } : { id: id(), name, phone, relation: '' })
    return true
  }
  const askWho = (lead: string) => to('who', <><p>{lead}</p>{current().contacts.length > 0 && <div className="tc-row-of">{current().contacts.slice(0, 5).map((c) => <button key={c.id} type="button" className="tc-pill" onClick={() => (add({ me: true, body: c.name }), void someone(c.name, dialable(c.phone) ?? '', d.current.text))}>{c.name}</button>)}</div>}</>)
  /** The number of someone saved in contacts. Two people with one name are asked about. */
  const numberOf = (who: string) => {
    const got = matches(current().contacts, who)
    const all = new Set(got.map((c) => dialable(c.phone)).filter(Boolean))
    return all.size === 1 ? [...all][0]! : ''
  }
  const someone = (to: string, phone: string, text = '') => (d.current = { ...BLANK, kind: 'person', to: to.slice(0, 40), phone: phone || numberOf(to), text }, ready())
  /** Short follow-ups. False when this is a new request. */
  const follows = (said: string): boolean => {
    const n = nextOf(said), last = kept.last, person = last?.kind === 'person'
    if (step === 'start' && kept.offered && last && YES.test(said)) return (again(), true)
    if (!n) return false
    if (n.do === 'cancel') return (step === 'start' ? (kept.offered = false, bot('Okay. Nothing is waiting. What next?')) : reset(), true)
    if (n.do === 'help') return (void chatOr(said, HELP), true)
    if (n.do === 'thanks') return (void chatOr(said, 'Happy to help. Anyone else I should call?'), true)
    if (n.do === 'repeat') return (bot(kept.heard ?? 'I have not finished a call for you yet.'), true)
    if (!last) return n.do === 'again' && !n.who ? (bot('There is no earlier call to repeat. Who should I call?'), true) : false
    if (n.do === 'again') {
      if (!n.who || matches([{ id: '', name: last.to, phone: last.phone, relation: '' }], n.who).length) return (again(), true)
      return numberOf(n.who) ? (void someone(n.who, ''), true) : false
    }
    if (n.do === 'text' && person) return (newText(), true)
    if (n.do === 'number' && (person || last.self)) return (kept.was = last.phone, d.current = { ...last, phone: '' }, void ready(), true)
    if ((n.do === 'other' || n.do === 'number') && last.kind === 'shop' && !last.self && shops.current.length) return (other(), true)
    return false
  }

  const understand = async (said: string) => {
    if (/^(call me|(call|ring) my (own )?(phone|number)|mujhe (call|phone) karo)$/i.test(said)) return (d.current = { ...BLANK, self: true, phone: current().settings.mine, what: 'bike servicing', questions: ask(BASICS), to: 'Sharma Store (you)' }, ready())
    if (/^call a business$/i.test(said)) return to('start', 'What do you need, and where? For example: bike servicing in Jaipur.')
    const { phone: typed, rest } = numberIn(said)
    if (typed && /^((please|call|ring|phone|dial|this|number|on|ko|karo|lagao)\b\s*)*$/i.test(rest)) return (d.current = { ...BLANK, kind: 'person', phone: typed }, to('who', 'Whose number is that?'))
    if (/call (a |my )?(friend|family)( or family)?$/i.test(said)) return (d.current = { ...BLANK, kind: 'person' }, askWho('Sure. Who should I call?'))
    if (toMe(said)) return to('start', (await talk(said))?.say || 'Yes, I am an AI, and I say so at the start of every call.')
    const p = await post<Plan & { message?: { to: string; text: string } | null; search?: string }>('plan', { text: said, today: today(), currency: 'INR', notes: [] })
    const last = kept.last?.kind === 'person' ? kept.last : undefined
    if (toMe(said, p.message?.to || (p.job ? '' : PEOPLE.exec(said)?.[0]))) return to('start', (await talk(said))?.say || HELP)
    if (p.message) return isThem(p.message.to) ? (last ? someone(last.to, last.phone, p.message.text) : (d.current = { ...BLANK, kind: 'person', text: p.message.text }, askWho('Who should I call?'))) : someone(p.message.to, typed, p.message.text)
    const known = PEOPLE.exec(said)
    if (!p.job && known) return someone(known[0], typed)
    if (!p.job) return to('start', (await talk(said))?.say || `I did not get that. ${HELP}`)
    const questions = ask(p.job.questions.length ? p.job.questions : BASICS)
    d.current = { ...BLANK, what: p.job.what, search: p.job.business && !p.job.business.phone ? p.job.business.name : p.search ?? '', questions, to: p.job.business?.name ?? '', phone: p.job.business?.phone ?? '' }
    if (p.job.business && dialable(p.job.business.phone)) {
      if (owner) return ready()
      // A visitor's shop calls go only to numbers from our own search.
      d.current = { ...d.current, to: '', phone: '', search: p.job.business.name || d.current.search }
      bot('I only ring shop numbers that I find myself, so let me look it up.')
    }
    if (p.job.place) return search({ near: p.job.place })
    to('where', <><p>{`Looking for ${p.job.business?.name ?? p.job.what}. Where are you?`}</p><button type="button" className="tc-pill is-main tc-locate" onClick={locate}><LocateFixed size={18} />Use my location</button>{current().settings.place && <button type="button" className="tc-pill" onClick={() => (add({ me: true, body: current().settings.place }), void search({ near: current().settings.place }))}>{current().settings.place}</button>}</>)
  }
  const send = (raw: string) => {
    const said = raw.trim()
    if (!said || busy || step === 'calling') return
    add({ me: true, body: step === 'otp' ? '••••' : said })
    const j = d.current, n = nextOf(said)
    if (step === 'otp') {
      const otp = said.replace(/\D/g, '')
      if (n?.do === 'cancel') return reset()
      if (n?.do === 'code' || n?.do === 'again') return prove(current().settings.mine)
      if (n?.do === 'number') return j.self ? void follows(said) : to('mine', 'What is your own mobile number?')
      if (otp.length < 4) return bot('Type the code you were given. To get another one, say “new code”.')
      return void run(async () => {
        kept.proof = (await post<{ proof: string }>('public/prove', { mine: current().settings.mine, otp })).proof
        await ring()
      })
    }
    // While it waits for a name, a number or a message, only a cancel is not the answer.
    if (step !== 'start' && step !== 'confirm' && step !== 'pick' ? n?.do === 'cancel' && follows(said) : follows(said)) return
    if (step === 'where' && !QUESTION.test(said)) return void search({ near: said })
    if (step === 'pick' || (shops.current.length && step !== 'confirm' && step === 'start' && whichShop(said, shops.current.map((s) => s.name)).length)) {
      const at = whichShop(said, shops.current.map((s) => s.name))
      if (at.length === 1) return pick(at[0]!, true)
      if (at.length) return bot(`Which one: ${at.map((i) => `${i + 1}, ${shops.current[i]!.name}`).join(' or ')}?`)
      if (/^\d+$/.test(said)) return bot(`Pick a number from 1 to ${shops.current.length}.`)
      if (step === 'pick' && QUESTION.test(said)) return void chatOr(said, () => understand(said))
    }
    if (step === 'confirm') {
      if (/^(no|nahi|nahin|cancel|stop|mat karo|rehne do)\b/i.test(said)) return reset()
      if (YES.test(said)) return go.current ? go.current() : bot(shut())
      if (QUESTION.test(said)) return void chatOr(said, () => understand(said))
    }
    // "Why do you need it?" is not a name, a number or a place. A message may well be a question, so that step is left alone.
    if ((step === 'where' || step === 'who' || step === 'number' || step === 'name' || step === 'mine') && QUESTION.test(said)) return void chatOr(said, { where: 'I only need your area and city, to find shops near you.', who: 'I need the name of the person to call.', number: 'I need a full 10 digit Indian mobile number.', name: 'The call says who it is for, so I need a name.', mine: 'It proves the call comes from a real person. The code is free.' }[step])
    // Words where a number should be, or a whole sentence where a name should be, are a remark or a change of mind.
    if ((step === 'number' || step === 'mine') && said.replace(/\D/g, '').length < 5) return void chatOr(said, 'I need a full 10 digit Indian mobile number.')
    const named = said.replace(/^(hi,? )?(my name is|i am|i'?m|this is|it'?s|mera naam|main)\s+/i, '').replace(/\s+(hai|hoon|here)[.!]*$/i, '')
    if (step === 'name' && named.split(/\s+/).length > 3) return void chatOr(said, 'The call says who it is for, so I need a name.')
    if (step === 'start' && SMALL.test(said)) return void chatOr(said, HELP)
    if (step === 'who') {
      const { phone, rest } = numberIn(said)
      return rest ? void someone(rest, phone || j.phone, j.text) : (d.current = { ...j, phone }, bot('And their name?'))
    }
    if (step === 'number') return dialable(said) ? (d.current = { ...j, phone: dialable(said)! }, ready()) : bot('I need a full 10 digit Indian mobile number.')
    if (step === 'text') return (d.current = { ...j, text: said.slice(0, 240) }, ready())
    if (step === 'name') return (setSettings({ name: named.slice(0, 30) }), ready())
    if (step === 'mine') return dialable(said) ? prove(dialable(said)!) : bot('I need a full 10 digit Indian mobile number.')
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
        {turns.map((t, i) => <div key={i} className={`tc-turn ${t.me ? 'is-you' : ''}`} inert={i < turns.length - 1 || busy}>{!t.me && typeof t.body === 'string' ? <Typed text={t.body} onGrow={() => keepUp()} /> : t.body}</div>)}
        {busy && <div className="tc-turn tc-thinking" aria-label="Thinking"><i /><i /><i /></div>}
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
