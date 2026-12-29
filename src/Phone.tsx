/** A phone with trunkcall inside. You tell it what to ask, it rings you as if you were the shop, and you talk. Voice first; the keyboard turns the same call into a chat. */
import { ChevronRight, Keyboard, Mic, MicOff, Phone as PhoneIcon, PhoneOff, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { show, type Job } from '../shared/core.ts'
import { Ask, Typing } from './Ask.tsx'
import { PRACTICE } from './hear.ts'
import { Paper } from './Paper.tsx'
import { Ascii } from './scenes/Ascii.tsx'
import { SlipRow } from './Slip.tsx'
import { ring } from './sounds.ts'
import { addJob, current, newJob, newShop, removeJob, useData } from './store.ts'
import { go } from './ui.tsx'
import { useConversation } from './useConversation.ts'
import { voiceOf } from '../shared/voices.ts'
import { tongueOf } from '../shared/tongues.ts'
import { LanguagePicker, languageName } from './LanguagePicker.tsx'
import { VoicePicker } from './VoicePicker.tsx'
import { chatter } from './Hear.tsx'
import { speech } from './scenes/Bloom.tsx'
import { hush, mic, useRecorder } from './voice.ts'

type Screen = 'home' | 'languages' | 'practice' | 'voices' | 'ask' | 'plan' | 'ringing' | 'call'
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const TRIP = { hinglish: ['Robot ho kya?', 'Ek minute, dekhta hoon', 'Kitne piece chahiye?'], en: ['Are you a robot?', 'One minute, let me check', 'How many do you need?'] }

function useTime() {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])
}

/** The call itself. */
function Call({ job, onAgain }: { job: Job; onAgain: () => void }) {
  const { settings } = useData(), { lang } = settings
  const [chat, setChat] = useState(false)
  const [muted, setMuted] = useState(false)
  const listen = useRef(() => {})
  const c = useConversation(job, job.shops[0]!, 'practice', () => listen.current())
  const rec = useRecorder((t) => void c.answer(t), (m) => { c.setError(m); if (/microphone/.test(m)) setChat(true) }, true)
  listen.current = () => { if (!chat && !muted && rec.state === 'idle') void rec.toggle() }
  const ended = useRef(0)
  if (c.over && !ended.current) ended.current = Math.max(1, c.seconds())
  useTime()
  const talking = useRef(false)
  talking.current = c.speaking
  // The flower behind the phone opens with the caller's voice, and answers to yours from its rim.
  useEffect(() => { speech.level = () => (talking.current ? chatter() : mic.level); return () => void (speech.level = () => 0) }, [])
  useEffect(() => void (speech.from = c.speaking ? 'centre' : 'rim'), [c.speaking])
  const foot = useRef<HTMLDivElement>(null)
  useEffect(() => void foot.current?.parentElement?.scrollTo({ top: 1e6, behavior: 'smooth' }), [c.lines.length, chat, c.busy])
  const said = c.lines.at(-1)!, on = rec.state === 'recording'
  const state = c.over ? 'Call ended' : on ? 'Your turn. Just talk.' : rec.state === 'writing' ? 'Writing that down…' : c.busy ? 'Thinking…' : c.speaking ? 'trunkcall is speaking' : muted ? 'You are muted' : 'Tap the mic to talk'
  const send = (t: string) => (rec.cancel(), c.answer(t))
  const end = () => (rec.cancel(), c.hangUp())
  const got = job.questions.filter((q) => c.so?.answer[q.id])
  if (c.over && !c.speaking) return (
    <div className="tc-app is-done">
      <h2>{got.length ? 'Here’s what it understood' : 'Nothing written down'}</h2>
      {got.length ? (
        <Paper className="tc-phone-slip">
          {job.questions.map((q) => { const f = c.so?.answer[q.id]; return <SlipRow key={q.id} label={q.label} value={f && show(f, q.kind, job.currency)} words={f && `“${c.lines.findLast((l) => l.who === 'shop' && l.own && l.text.toLowerCase().includes(f.quote.toLowerCase()))?.own ?? f.quote}”`} sure={f && f.by === 'shop'} fresh /> })}
        </Paper>
      ) : <p>You hung up before it had an answer, so it filled in nothing.</p>}
      {got.length > 0 && <p>PAKKA means your own words prove it. Anything else is MAYBE.</p>}
      <div className="tc-app-end">
        <button type="button" className="tc-pill is-main" onClick={onAgain}>Call again</button>
        {c.so && <button type="button" className="tc-pill" onClick={() => go(`requests/${job.id}`)}>See the full call</button>}
      </div>
    </div>
  )
  return (
    <div className={`tc-app is-call ${chat ? 'is-chat' : ''}`}>
      <div className="tc-call-head"><strong>trunkcall AI</strong><span className="tc-timer" aria-label="Call time">{clock(ended.current || c.seconds())}</span></div>
      {chat ? (
        <div className="tc-chat" role="log" aria-label="The call so far">
          {c.lines.map((l, i) => <p key={i} className={l.who === 'shop' ? 'is-you' : ''}>{l.own ?? l.text}{l.own && l.own !== '…' && <small>{l.text}</small>}</p>)}
          {c.busy && <p aria-label="trunkcall is thinking">…</p>}
          {c.lines.length === 1 && !settings.tongue && <div className="tc-ideas">{TRIP[lang].map((t) => <button key={t} type="button" onClick={() => void send(t)}>{t}</button>)}</div>}
          <div ref={foot} />
        </div>
      ) : (
        <>
          <Ascii shape="ball" live={on} className="tc-ball" />
          <p className="tc-state" role="status">{state}</p>
          <p className={`tc-now ${said.who === 'shop' ? 'is-you' : ''}`}>{said.own ?? said.text}</p>
        </>
      )}
      {c.error && <p className="tc-oops" role="alert">{c.error}</p>}
      <div className="tc-got" aria-label="Written down so far">{job.questions.map((q) => { const f = c.so?.answer[q.id]; return <span key={q.id} className={f ? 'is-got' : ''}>{f ? `${q.label}: ${show(f, q.kind, job.currency)}` : q.label}</span> })}</div>
      {chat && !c.over && <Typing label="What the shop said" placeholder="Answer as the shop" busy={c.busy} onSend={send} />}
      <div className="tc-keys">
        <button type="button" className="tc-key" aria-pressed={chat} aria-label={chat ? 'Back to voice' : 'Type instead'} onClick={() => { if (!chat) rec.cancel(); setChat(!chat); c.setError('') }}>{chat ? <Volume2 /> : <Keyboard />}</button>
        <button type="button" className={`tc-key is-mic ${on ? 'is-on' : ''}`} disabled={c.busy || c.over || rec.state === 'writing'} aria-label={on ? 'Done talking' : 'Talk'} onClick={() => { setMuted(false); c.interrupt(); void rec.toggle() }}>{on ? <Square /> : <Mic />}</button>
        <button type="button" className="tc-key" aria-pressed={muted} aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => { if (!muted) rec.cancel(); setMuted(!muted) }}><MicOff /></button>
        <button type="button" className="tc-key is-end" aria-label="End call" onClick={end}><PhoneOff /></button>
      </div>
    </div>
  )
}

export function Phone() {
  const { settings } = useData()
  const [screen, setScreen] = useState<Screen>('home')
  const [job, setJob] = useState<Job>()
  const [first, setFirst] = useState('')
  const [typing, setTyping] = useState(false)
  const [error, setError] = useState('')
  const kept = useRef<string>(undefined)
  const body = useRef<HTMLDivElement>(null)
  useTime()
  /** A call where nobody said anything is not worth a place in your list. */
  const tidy = () => { const j = current().jobs.find((x) => x.id === kept.current); if (j && j.shops[0]!.status === 'new') removeJob(j.id); kept.current = undefined }
  useEffect(() => tidy, [])
  useEffect(() => {
    if (screen !== 'ringing') return
    ring()
    const t = setInterval(ring, 2600)
    return () => (clearInterval(t), hush())
  }, [screen])
  const plan = (j: { what: string; questions: Job['questions']; currency?: string }) => (setJob(newJob({ currency: 'INR', ...j, shops: [newShop({ name: 'Sharma Store (you)' })] })), setScreen('plan'))
  const need = (text: string) => (setError(''), setFirst(text), setScreen('ask'), true)
  const rec = useRecorder((t) => void (t.trim() && need(t)), (m) => (setError(m), /microphone/.test(m) && setTyping(true)), true)
  const on = rec.state === 'recording'
  const pickUp = () => { addJob(job!); kept.current = job!.id; setScreen('call') }
  const home = () => { tidy(); setError(''); setScreen('home') }
  const again = () => { tidy(); plan({ what: job!.what, questions: job!.questions, currency: job!.currency }) }
  /** The phone turns a little towards the pointer. */
  const tilt = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5
    body.current!.style.setProperty('--ry', `${x * 14}deg`)
    body.current!.style.setProperty('--rx', `${-y * 8}deg`)
    body.current!.style.setProperty('--gx', `${50 + x * 90}%`)
  }
  const inside: Record<Screen, ReactNode> = {
    home: (
      <div className="tc-app is-home">
        <Ascii shape="ball" live={on} className="tc-ball" />
        <h2>{on ? 'Listening…' : rec.state === 'writing' ? 'Writing that down…' : 'Who should I call?'}</h2>
        {error && <p className="tc-oops" role="alert">{error}</p>}
        <button type="button" className="tc-voice-now" onClick={() => (rec.cancel(), setScreen('voices'))}>{`Voice: ${voiceOf(settings.speaker).name}`}<ChevronRight size={16} /></button>
        <div className="tc-ideas">
          {['Call my phone', 'Call a friend or family', 'Call a business'].map((t) => <button key={t} type="button" onClick={() => (rec.cancel(), need(t))}>{t}</button>)}
          <button type="button" onClick={() => (rec.cancel(), setError(''), setScreen('practice'))}>Practise a call</button>
        </div>
        {typing && <Typing label="What should trunkcall ask about?" placeholder="Phone repair near me" busy={false} onSend={need} />}
        <div className="tc-keys">
          <button type="button" className="tc-key" aria-pressed={typing} aria-label={typing ? 'Hide the keyboard' : 'Type instead'} onClick={() => (rec.cancel(), setTyping(!typing))}><Keyboard /></button>
          <button type="button" className={`tc-key is-mic ${on ? 'is-on' : ''}`} disabled={rec.state === 'writing'} aria-label={on ? 'Done talking' : 'Say what to ask'} onClick={() => (setError(''), void rec.toggle())}>{on ? <Square /> : <Mic />}</button>
          <button type="button" className="tc-key is-lang" aria-label={`Speaks ${languageName(settings)}. Change language`} onClick={() => (rec.cancel(), setScreen('languages'))}>{tongueOf(settings.tongue)?.key ?? (settings.lang === 'en' ? 'EN' : 'हि')}</button>
        </div>
      </div>
    ),
    languages: (
      <div className="tc-app is-voices">
        <h2>Which language?</h2>
        <LanguagePicker />
        <div className="tc-app-end"><button type="button" className="tc-pill is-main" onClick={() => setScreen('home')}>Use {languageName(settings)}</button></div>
      </div>
    ),
    practice: (
      <div className="tc-app is-voices">
        <h2>What do you sell?</h2>
        <p>I’ll call, and you answer as the shop.</p>
        <ul className="tc-sell">{PRACTICE.map((s) => <li key={s.id}><button type="button" onClick={() => plan(s)}><strong>{s.what}</strong><small>{s.questions.map((q) => q.label).join(', ')}</small></button></li>)}</ul>
        <div className="tc-app-end"><button type="button" className="tc-pill" onClick={home}>Back</button></div>
      </div>
    ),
    voices: (
      <div className="tc-app is-voices">
        <h2>Pick a voice</h2>
        <VoicePicker />
        <div className="tc-app-end"><button type="button" className="tc-pill is-main" onClick={() => (hush(), setScreen('home'))}>Use {voiceOf(settings.speaker).name}</button></div>
      </div>
    ),
    ask: <Ask first={first} onHome={home} onPractise={(what, questions) => plan({ what, questions })} />,
    plan: job && (
      <div className="tc-app is-plan">
        <p>I’ll call you as if you sell this:</p>
        <h2>{job.what}</h2>
        <ul>{job.questions.map((q) => <li key={q.id}>{q.label}</li>)}</ul>
        <p>Nothing happens until you say yes.</p>
        <div className="tc-app-end">
          <button type="button" className="tc-pill is-main" onClick={() => setScreen('ringing')}>Yes, call me</button>
          <button type="button" className="tc-pill" onClick={home}>Ask something else</button>
        </div>
      </div>
    ),
    ringing: job && (
      <div className="tc-app is-ringing">
        <h2>trunkcall AI</h2>
        <p role="status">{`calling your shop about ${job.what}`}</p>
        <Ascii shape="elephant" live level={() => 0.35 + 0.35 * Math.sin(performance.now() / 90)} className="tc-ringer" />
        <div className="tc-answer">
          <button type="button" className="tc-key is-end" aria-label="Decline" onClick={home}><PhoneOff /></button>
          <button type="button" className="tc-key is-yes" aria-label="Pick up" onClick={pickUp}><PhoneIcon /></button>
        </div>
      </div>
    ),
    call: job && <Call key={job.id} job={job} onAgain={again} />,
  }
  return (
    <div className="tc-phone-stage" onPointerMove={tilt} onPointerLeave={() => ['--rx', '--ry', '--gx'].forEach((v) => body.current?.style.removeProperty(v))}>
      <div ref={body} className="tc-phone" role="group" aria-label="A phone with trunkcall inside">
        <i className="tc-side is-l1" aria-hidden /><i className="tc-side is-l2" aria-hidden /><i className="tc-side is-l3" aria-hidden /><i className="tc-side is-r" aria-hidden />
        <div className="tc-screen">
          <div className="tc-status" aria-hidden><span>{new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false })}</span><i className={screen === 'call' || on ? 'is-live' : ''}><b /><b /><b /><b /></i><span>5G ▮▮▮</span></div>
          {inside[screen]}
          <div className="tc-bar" aria-hidden />
        </div>
        <div className="tc-shine" aria-hidden />
      </div>
    </div>
  )
}
