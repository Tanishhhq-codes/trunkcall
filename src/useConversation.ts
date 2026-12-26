import { useEffect, useRef, useState } from 'react'
import { nextLine, openingLine, type Found, type Job, type Lang, type Line, type Shop } from '../shared/core.ts'
import { goodbye, talk } from '../shared/talk.ts'
import { tongueOf } from '../shared/tongues.ts'
import { his, spokenBy, voiceOf } from '../shared/voices.ts'
import { finish } from './caller.ts'
import { note, today, useData } from './store.ts'
import { hush, post, say } from './voice.ts'

/** One call between trunkcall and whoever plays the shop: the practice window and the phone on "Try it" share it. `onQuiet` runs when trunkcall has finished speaking and it is the other side's turn. */
export function useConversation(job: Job, shop: Shop, mode: 'practice' | 'you', onQuiet?: () => void) {
  const { lang: chosen, tongue, voice, name, speaker } = useData().settings
  // In another language the call is thought through in English, and spoken in theirs.
  const other = mode === 'practice' ? tongueOf(tongue) : undefined, lang: Lang = other ? 'en' : chosen
  const who = voiceOf(speaker)
  const opening = spokenBy(who, openingLine(job, lang, name, shop.name.replace(/ \(you\)$/, '')))
  const [lines, setLines] = useState<Line[]>([{ who: 'rova', text: opening, ...(other && { own: '…' }) }])
  const [so, setSo] = useState<Found>()
  const [over, setOver] = useState(false)
  const [turns, setTurns] = useState(0)
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState('')
  const began = useRef(Date.now())
  const spoke = useRef(false)
  const saying = useRef(0)
  const gone = useRef(false)
  const quiet = useRef(onQuiet)
  quiet.current = onQuiet

  /** Our line in their language. If it cannot be translated it is said in English, so the call goes on. */
  const theirs = async (text: string): Promise<Line> => {
    const own = other && (await post<{ text: string }>('translate', { text, to: other.code, voice: speaker }).then((r) => r.text, () => ''))
    return { who: 'rova', text, ...(own && { own }) }
  }
  const speak = async ({ text, own }: Line, l = lang, last = false) => {
    const mine = ++saying.current
    setSpeaking(true)
    await say(own ?? text, voice, l, 'rova', undefined, own && other?.code).catch((e) => setError((e as Error).message))
    if (mine !== saying.current || gone.current) return
    setSpeaking(false)
    if (!last) quiet.current?.()
  }
  useEffect(() => {
    gone.current = false
    if (mode === 'practice' && !spoke.current) (spoke.current = true), note(`Approved a practice call with ${shop.name}`), void theirs(opening).then((l) => { if (gone.current) return; setLines((all) => [l, ...all.slice(1)]); void speak(l) })
    return () => { gone.current = true }
  }, [])

  const keep = (all: Line[], f: Found) => finish(job, shop, all, f, { mode, seconds: mode === 'practice' ? Math.round((Date.now() - began.current) / 1000) : undefined, callId: undefined })
  /** What the other side said. False if it could not be read, so that the words can be tried again. */
  const answer = async (text: string): Promise<boolean> => {
    if (!text.trim() || busy || over) return true
    setBusy(true)
    setError('')
    interrupt()
    const before = lines, own = text.trim()
    setLines([...before, { who: 'shop', text: own }])
    let next: Line[] = [...before, { who: 'shop', text: own }]
    if (other) {
      const english = await post<{ text: string }>('translate', { text: own, from: other.code }).then((r) => r.text, (e) => (setError((e as Error).message), ''))
      if (gone.current) return true
      if (!english) return setLines(before), setBusy(false), false
      next = [...before, { who: 'shop', text: english, own }]
    }
    setLines(next)
    // Our lines are recognised in the form they are written in, whoever says them.
    const known = next.map((l) => (l.who === 'rova' ? { ...l, text: his(l.text) } : l))
    try {
      // Hellos, "who is this?", "hold on" and a plain yes or no are answered here, at once, with no AI and no credit.
      const quick = mode === 'practice' && next.length < 40 ? talk({ what: job.what, questions: job.questions, name, answer: so?.answer ?? {}, lang: so?.lang ?? lang }, known) : null
      if (quick) {
        quick.line = spokenBy(who, quick.line)
        const f: Found = { answer: quick.answer, outcome: quick.outcome, promise: so?.promise ?? null, say: quick.line, lang: quick.lang }
        const ours = await theirs(quick.line), all: Line[] = [...next, ours]
        // A person takes a moment before replying.
        await new Promise((r) => setTimeout(r, 450))
        if (gone.current) return true
        setLines(all)
        setSo(f)
        if (!quick.more) setOver(true), keep(all, f)
        void speak(ours, quick.lang, !quick.more)
      } else {
        const now = await post<Found>('read', { currency: job.currency, what: job.what, questions: job.questions, lines: known, today: today() })
        if (gone.current) return true
        const f: Found = { ...now, answer: { ...so?.answer, ...now.answer }, promise: now.promise ?? so?.promise ?? null }
        if (mode === 'you') return keep(next, f), setOver(true), true
        const { line: plain, more } = nextLine(job, f, turns)
        const done = !more && !f.asked && f.outcome === 'answered' && job.questions.every((q) => f.answer[q.id]?.by === 'shop')
        const line = spokenBy(who, done ? goodbye(f.lang) : plain)
        const ours = await theirs(line), all: Line[] = [...next, ours]
        if (gone.current) return true
        setLines(all)
        setSo(f)
        setTurns(turns + 1)
        if (!more) setOver(true), keep(all, f)
        void speak(ours, f.lang, !more)
      }
      setBusy(false)
      return true
    } catch (e) {
      setError((e as Error).message)
      setLines(lines)
      setBusy(false)
      return false
    }
  }
  /** Cuts trunkcall off, so that you can speak over it. */
  const interrupt = () => { saying.current++; hush(); setSpeaking(false) }
  /** Puts the phone down. What was already said is kept. */
  const hangUp = () => {
    interrupt()
    if (!over && so) keep(lines, so)
    setOver(true)
  }
  return { lines, so, over, busy, speaking, turns, error, setError, answer, interrupt, hangUp, seconds: () => Math.round((Date.now() - began.current) / 1000) }
}
