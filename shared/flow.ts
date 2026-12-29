/**
 * How a phone call may go, from a draft to a finished call, as one pure function: step(state, event) => { state, effects }.
 * It reads no clock and does no I/O. The tests/flow*.test.ts files walk every state it can reach.
 *
 * In a real call Sarvam's hosted agent does the talking. The checks before dialling (mayDial) and the opening are fixed by the server,
 * and a number is blocked once the call has been checked. What happens in between is modelled here, not enforced on that agent.
 */
import { checkLine, closingLine, dialable, openingLine, spokenName, type Lang, type Question } from './core.ts'
import { practiceOpening, type SceneId } from './practice.ts'
import { mayDial, type Approval, type Ask, type Refusal, type World } from './rules.ts'
import { hers } from './voices.ts'

/** The first words of a personal call. The message waits for a yes. */
export const PERSONAL_OPENING: Record<Lang, string> = {
  en: "Hi, I'm an AI assistant calling for <name>. Can I give you a message from them?",
  hinglish: 'Namaste, main ek AI assistant hoon, <name> ki taraf se call kar raha hoon. Kya main unka ek message de sakta hoon?',
}
export const personalOpening = (name: string, lang: Lang) => PERSONAL_OPENING[lang].replace('<name>', () => name.trim())

interface Common { phone: string; /** Who the call is for. */ name: string; lang: Lang; /** The call has a woman's voice. */ her?: boolean }
export interface ShopDraft extends Common { kind: 'shop'; shop: string; what: string; questions: Question[]; /** A practice call to the user's own phone. */ practice?: SceneId }
export interface PersonDraft extends Common { kind: 'person'; contact: string; message: string }
export type Draft = ShopDraft | PersonDraft

const questionLine = (q: Question, lang: Lang) => { const t = lang === 'en' ? q.en : q.hi; return `${t.charAt(0).toUpperCase()}${t.slice(1)}?` }
const turned = (d: Draft, s: string) => (d.her ? hers(s) : s)
/** The user's words, in the order they are said: the opening, then the questions or the message. */
export const script = (d: Draft): string[] => d.kind === 'shop'
  ? [turned(d, d.practice ? practiceOpening(d.practice, d.name, d.lang) : openingLine(d, d.lang, d.name, d.shop)), ...d.questions.map((q) => questionLine(q, d.lang))]
  : [turned(d, personalOpening(d.name, d.lang)), d.message]
/** What the user approves and what mayDial compares: the number and the whole script. */
export const askOf = (d: Draft): Ask => ({ kind: d.kind, phone: dialable(d.phone) ?? '', text: script(d).join('\n'), ...(d.kind === 'person' ? { contact: d.contact } : {}) })
const complete = (d: Draft) => !!dialable(d.phone) && (d.kind === 'shop' ? !!spokenName(d.shop) && d.questions.length > 0 : !!d.name.trim() && !!d.message.trim())

export type Phase = 'draft' | 'awaiting' | 'approved' | 'dialling' | 'ringing' | 'opening' | 'asking' | 'message' | 'closing' | 'ended'
export type Outcome = 'answered' | 'declined' | 'silent' | 'call_later' | 'wrong_number' | 'objected' | 'no_answer' | 'busy' | 'failed' | 'hung_up' | 'cancelled' | 'do_not_call'
export interface Call {
  id: string; draft: Draft; phase: Phase; approval?: Approval
  /** Which line of the script was said last. */
  at: number
  /** Silences in a row. */
  quiet: number
  /** Turns that did not move the call on. */
  stalls: number
  outcome?: Outcome
  /** False from the moment someone picks up until the finished call has been checked for an objection. */
  checked: boolean
  /** They asked to book, order or be paid, and the user has not answered yet. */
  wants: boolean
}
export interface State { calls: Record<string, Call>; contacts: World['contacts']; blocked: string[]; today: number; cap: number; /** Milliseconds. Only a time event moves it. */ now: number }

type On = { call: string }
export type FlowEvent =
  // The user.
  | (On & { type: 'write' | 'edit'; draft: Draft })
  | (On & { type: 'propose' | 'approve' | 'withdraw' | 'cancel' | 'dial' | 'bookingYes' })
  | { type: 'contacts'; contacts: World['contacts'] }
  // The phone line.
  | (On & { type: 'ringing' | 'connected' | 'busy' | 'noAnswer' | 'failed' | 'hungUp' })
  // The other person. "asks" is a question the script does not cover, "asksToBook" covers booking, ordering and paying.
  | (On & { type: 'yes' | 'no' | 'answer' | 'silence' | 'asks' | 'asksToBook' | 'objects' | 'wrongNumber' | 'callLater' })
  // The check of a finished call, and the clock.
  | (On & { type: 'reviewed'; objected: boolean })
  | { type: 'time'; now: number }

/** There is no effect that books, orders or pays. A yes from the user to a booking only becomes a note for them. */
export type Effect =
  | (On & { type: 'askUser' | 'dial'; ask: Ask })
  | (On & { type: 'say'; kind: 'opening' | 'question' | 'message' | 'repeat' | 'checkLater' | 'closing'; text: string })
  | (On & { type: 'hangUp' })
  | { type: 'blockNumber'; phone: string }
  | (On & { type: 'noteFollowUp'; about: 'question' | 'booking' | 'booking_yes' | 'call_later' | 'wrong_number' })
  | (On & { type: 'notifyUser'; what: Outcome | Refusal | 'incomplete' | 'booking' })
export type Result = { state: State; effects: Effect[] }

/** After this many turns that lead nowhere, trunkcall says goodbye. */
export const MAX_STALLS = 3
const TALKING: Phase[] = ['opening', 'asking', 'message', 'closing']
const LIVE: Phase[] = ['dialling', 'ringing', ...TALKING]
export const isTalking = (c: Call) => TALKING.includes(c.phase)
export const isLive = (c: Call) => LIVE.includes(c.phase)

export const start = (o: Pick<State, 'contacts' | 'cap' | 'now'> & Partial<State>): State => ({ calls: {}, blocked: [], today: 0, ...o })
/** What mayDial needs to know. A number stays busy until its last call has been checked. */
export const worldOf = (s: State): World => ({
  contacts: s.contacts, blocked: s.blocked, today: s.today, cap: s.cap, now: new Date(s.now),
  busy: Object.values(s.calls).filter((c) => isLive(c) || !c.checked).map((c) => askOf(c.draft).phone),
})
const indiaDay = (ms: number) => Math.floor((ms + 5.5 * 3600_000) / 86_400_000)

function goodbye(d: Draft, outcome: Outcome) {
  const en = d.lang === 'en'
  if (outcome === 'objected') return en ? 'Sorry to trouble you. I will not call again.' : 'Maaf kijiye. Main dobara call nahi karunga.'
  if (outcome === 'silent') return en ? 'I will hang up now. Thank you.' : 'Main ab phone rakhta hoon. Dhanyavaad.'
  if (outcome === 'declined' || outcome === 'cancelled') return en ? 'No problem. Thank you for your time.' : 'Koi baat nahi. Aapke samay ke liye dhanyavaad.'
  if (outcome === 'wrong_number' || outcome === 'call_later') return closingLine(d.lang, outcome)
  return d.kind === 'shop' ? closingLine(d.lang) : en ? 'Thank you, I will let them know.' : 'Dhanyavaad, main unhe bata dunga.'
}
const later = (d: Draft) => (d.kind === 'shop' ? checkLine(d.lang, d.what) : d.lang === 'en' ? 'I will ask and get back to you.' : 'Main unse pooch kar aapko bataunga.')

export function step(s: State, e: FlowEvent): Result {
  const same: Result = { state: s, effects: [] }
  if (e.type === 'contacts') return { state: { ...s, contacts: e.contacts }, effects: [] }
  // Time never runs backwards. A new day in India starts a new count.
  if (e.type === 'time') return e.now > s.now ? { state: { ...s, now: e.now, today: indiaDay(e.now) > indiaDay(s.now) ? 0 : s.today }, effects: [] } : same

  const call = e.call
  const c = s.calls[call]
  const put = (next: Call, effects: Effect[], more: Partial<State> = {}): Result => ({ state: { ...s, ...more, calls: { ...s.calls, [call]: next } }, effects })
  const tell = (what: Extract<Effect, { type: 'notifyUser' }>['what']): Effect => ({ type: 'notifyUser', call, what })

  if (e.type === 'write' || e.type === 'edit') {
    if (!c && e.type === 'edit') return same
    // A call that is under way or not yet checked must not be forgotten.
    if (c && (isLive(c) || !c.checked)) return { state: s, effects: [tell('busy')] }
    // Any change makes a fresh draft, so an earlier yes is gone.
    return put({ id: call, draft: e.draft, phase: 'draft', at: 0, quiet: 0, stalls: 0, checked: true, wants: false }, [])
  }
  if (!c) return same

  const d = c.draft
  const say = (kind: Extract<Effect, { type: 'say' }>['kind'], text: string): Effect => ({ type: 'say', call, kind, text })
  const note = (about: Extract<Effect, { type: 'noteFollowUp' }>['about']): Effect => ({ type: 'noteFollowUp', call, about })
  const end = (outcome: Outcome, before: Effect[] = [], more: Partial<Call> = {}, world: Partial<State> = {}) =>
    put({ ...c, phase: 'ended', at: 0, quiet: 0, stalls: 0, outcome, ...more }, [...before, tell(outcome)], world)
  const hangUp: Effect = { type: 'hangUp', call }
  const bye = (outcome: Outcome) => say('closing', goodbye(d, outcome))
  const close = (outcome: Outcome, before: Effect[] = [], more: Partial<Call> = {}) => put({ ...c, phase: 'closing', at: 0, quiet: 0, stalls: 0, outcome, ...more }, [...before, bye(outcome)])
  const block = (before: Effect[]) => {
    const { phone } = askOf(d)
    return end('objected', [...before, { type: 'blockNumber', phone }], { checked: true }, { blocked: s.blocked.includes(phone) ? s.blocked : [...s.blocked, phone] })
  }

  switch (e.type) {
    case 'propose':
      if (isLive(c) || !c.checked || (c.phase !== 'draft' && c.phase !== 'ended')) return same
      if (!complete(d)) return { state: s, effects: [tell('incomplete')] }
      return put({ ...c, phase: 'awaiting', approval: undefined, outcome: undefined, wants: false }, [{ type: 'askUser', call, ask: askOf(d) }])
    case 'approve':
      return c.phase === 'awaiting' ? put({ ...c, phase: 'approved', approval: { id: `${call}:${s.now}`, ...askOf(d), at: s.now, used: false } }, []) : same
    case 'withdraw':
      return c.phase === 'awaiting' || c.phase === 'approved' ? put({ ...c, phase: 'draft', approval: undefined }, []) : same
    case 'cancel':
      if (c.phase === 'ended') return same
      return end('cancelled', isTalking(c) ? [...(c.phase === 'closing' ? [] : [bye('cancelled')]), hangUp] : isLive(c) ? [hangUp] : [], isLive(c) ? {} : { approval: undefined })
    case 'dial': {
      // The server's own check decides, whatever phase the call is in.
      const ask = askOf(d)
      const no = mayDial(c.approval, ask, worldOf(s))
      if (!no) return put({ ...c, phase: 'dialling', approval: { ...c.approval!, used: true } }, [{ type: 'dial', call, ask }], { today: s.today + 1 })
      if (no === 'expired') return put({ ...c, phase: 'awaiting', approval: undefined }, [tell(no), { type: 'askUser', call, ask }])
      if (no === 'do_not_call') return end(no, [], { approval: undefined })
      return { state: s, effects: [tell(no)] }
    }
    // Booking is not something trunkcall can do. The user's yes is written down for the user to act on.
    case 'bookingYes':
      return c.wants ? put({ ...c, wants: false }, [note('booking_yes')]) : same
    case 'ringing':
      return c.phase === 'dialling' ? put({ ...c, phase: 'ringing' }, []) : same
    case 'connected':
      return c.phase === 'dialling' || c.phase === 'ringing' ? put({ ...c, phase: 'opening', checked: false }, [say('opening', script(d)[0]!)]) : same
    case 'busy':
      return isLive(c) && !isTalking(c) ? end('busy') : same
    case 'noAnswer':
      return isLive(c) && !isTalking(c) ? end('no_answer') : same
    case 'failed':
      return isLive(c) ? end('failed') : same
    case 'hungUp':
      return isLive(c) ? end(c.outcome ?? 'hung_up') : same
    case 'reviewed':
      if (c.phase !== 'ended' || c.checked) return same
      return e.objected ? block([]) : put({ ...c, checked: true }, [])
  }

  // From here on the other person is speaking, or saying nothing.
  if (!isTalking(c)) return same
  // An objection beats everything: the call ends now and the number is never dialled again.
  if (e.type === 'objects') return block([bye('objected'), hangUp])
  // Goodbye has been said. Only what they still want to know is kept.
  if (c.phase === 'closing') {
    return end(c.outcome!, [...(e.type === 'asks' ? [note('question')] : e.type === 'asksToBook' ? [note('booking'), tell('booking')] : []), hangUp], { wants: c.wants || e.type === 'asksToBook' })
  }
  /** Says something without moving on, unless that has happened too often. */
  const stall = (effects: Effect[], more: Partial<Call> = {}) => c.stalls + 1 >= MAX_STALLS
    ? close(c.phase === 'opening' ? 'silent' : 'answered', effects.filter((x) => x.type !== 'say' || x.kind !== 'repeat'), more)
    : put({ ...c, quiet: 0, stalls: c.stalls + 1, ...more }, effects)
  const again = say('repeat', script(d)[c.at]!)

  switch (e.type) {
    case 'wrongNumber': return close('wrong_number', [note('wrong_number')])
    case 'callLater': return close('call_later', [note('call_later')])
    case 'asks': return stall([say('checkLater', later(d)), note('question')])
    case 'asksToBook': return stall([say('checkLater', later(d)), note('booking'), tell('booking')], { wants: true })
    case 'silence': return c.quiet ? end('silent', [bye('silent'), hangUp]) : stall([again], { quiet: 1 })
  }
  if (c.phase === 'opening') {
    // Words that are neither yes nor no are not permission.
    if (e.type === 'answer') return stall([again])
    if (e.type === 'no') {
      // "No" to "Am I speaking with ...?" is a wrong number. "No" to a message ends the call, but it is not "never call me": only an objection blocks.
      return d.kind === 'shop' ? close('wrong_number', [note('wrong_number')]) : end('declined', [bye('declined'), hangUp])
    }
    return put({ ...c, phase: d.kind === 'shop' ? 'asking' : 'message', at: 1, quiet: 0 }, [say(d.kind === 'shop' ? 'question' : 'message', script(d)[1]!)])
  }
  // Yes, no and anything else are all answers to a question, or a reply to the message.
  const next = script(d)[c.at + 1]
  return c.phase === 'asking' && next ? put({ ...c, at: c.at + 1, quiet: 0 }, [say('question', next)]) : close('answered')
}
