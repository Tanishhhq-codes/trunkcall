/** Walks every state shared/flow.ts can reach in a small world, with an onlooker that checks each step. Used by the flow*.test.ts files. */
import type { Question } from '../shared/core.ts'
import { isLive, isTalking, start, step, type Call, type Draft, type FlowEvent, type Phase, type Result, type State } from '../shared/flow.ts'

// ---- The small world that is searched in full ----
export const [A, B] = ['+919800000001', '+919800000002']
const MIN = 60_000, DAY = 86_400_000
/** Minutes after midnight in India. Just before opening, opening, exactly an hour after the first, just over an hour after opening, and closing time. */
const CLOCK = [599, 600, 659, 661, 1140]
const MIDNIGHT = Date.parse('2026-12-23T00:00:00+05:30')
export const at = (minute: number) => MIDNIGHT + minute * MIN
export const PRICE: Question = { id: 'q1', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price would be' }
const STOCK: Question = { id: 'q2', label: 'In stock', kind: 'yesno', hi: 'stock mein hai kya', en: 'whether it is in stock' }
const shop = (phone: string, questions: Question[]): Draft => ({ kind: 'shop', phone, shop: 'Gupta Digital', what: 'a fan', questions, name: 'Asha', lang: 'en' })
const person = (phone: string, contact: string, message: string, lang: 'en' | 'hinglish' = 'en'): Draft => ({ kind: 'person', phone, contact, message, name: 'Asha', lang })
export const SAVED = [{ id: 'mum', phone: A }]
export const SHOP = shop(B, [PRICE, STOCK]), EDITED = shop(B, [PRICE]), SAME_NUMBER = shop(A, [STOCK])
export const MUM = person(A, 'mum', 'I will be home by nine.'), MUM2 = person(A, 'mum', 'Main kal aaungi.', 'hinglish'), STRANGER = person(B, 'nobody', 'Hello there.')
const HALF = person(A, 'mum', ' ')

const PLAIN = ['propose', 'approve', 'withdraw', 'cancel', 'dial', 'bookingYes', 'ringing', 'connected', 'busy', 'noAnswer', 'failed', 'hungUp'] as const
export const THEIRS = ['yes', 'no', 'answer', 'silence', 'asks', 'asksToBook', 'objects', 'wrongNumber', 'callLater'] as const
export const eventsFor = (slots: string[], drafts: Draft[]): FlowEvent[] => slots.flatMap((call): FlowEvent[] => [
  ...drafts.flatMap((draft): FlowEvent[] => [{ type: 'write', call, draft }, { type: 'edit', call, draft }]),
  ...[...PLAIN, ...THEIRS].map((type): FlowEvent => ({ type, call })),
  { type: 'reviewed', call, objected: true }, { type: 'reviewed', call, objected: false },
])
export const TICK = 'tick' as const
export type Move = FlowEvent | typeof TICK
export interface World { name: string; from: State[]; moves: Move[]; slots: string[]; clock: number[] }
export const base = { contacts: SAVED, cap: 2, now: at(CLOCK[0]!) }
/** One call at a time in full detail: time, contacts, every draft, the daily limit, and calling again and again. */
export const ONE: World = { name: 'one call slot', slots: ['x'], clock: CLOCK, from: [start(base), start({ ...base, contacts: [] }), start({ ...base, blocked: [A] })], moves: [...eventsFor(['x'], [SHOP, EDITED, SAME_NUMBER, MUM, MUM2, STRANGER, HALF]), { type: 'contacts', contacts: SAVED }, { type: 'contacts', contacts: [] }, TICK] }
/** Two calls at once, to the same or different numbers, again with every event. */
export const TWO: World = { name: 'two call slots', slots: ['x', 'y'], clock: [600, 1140], from: [start({ ...base, now: at(600) })], moves: [...eventsFor(['x', 'y'], [SAME_NUMBER, MUM, EDITED]), TICK] }
/** A smaller part of it, for tests that need many runs. Nothing is claimed about the machine from this one alone. */
const CORE = ['write', 'propose', 'approve', 'withdraw', 'dial', 'connected', 'noAnswer', 'hungUp', 'yes', 'objects', 'reviewed']
export const TWO_SMALL: World = { ...TWO, name: 'two call slots, fewer events', moves: TWO.moves.filter((m) => m === TICK || CORE.includes(m.type)) }

// ---- What an onlooker remembers. It reads events and effects only, never the machine's own notes. ----
interface Yes { ask: string; phone: string; kind: string; contact?: string; lines: string[]; at: number }
interface Seen { shown?: Yes; yes?: Yes; /** The yes the current call runs on. */ on?: Yes; line: 'idle' | 'dialled' | 'open' | 'unchecked'; phone: string; opened: boolean; /** Goodbye has been said. */ bye: boolean; agreed: boolean; quiet: number; wants: boolean }
interface Watch { slots: Record<string, Seen>; objected: string[]; dials: number; contacts: State['contacts'] }
const unseen: Seen = { line: 'idle', phone: '', opened: false, bye: false, agreed: false, quiet: 0, wants: false }
export const askKey = (a: { kind: string; phone: string; text: string; contact?: string }) => `${a.kind}|${a.phone}|${a.contact ?? ''}|${a.text}`

export const SAFE = ['askUser', 'dial', 'say', 'hangUp', 'blockNumber', 'noteFollowUp', 'notifyUser']
/** Everything trunkcall may say that the user did not approve, word for word. None of it agrees to anything. */
export const FIXED = new Set([
  'Sorry to trouble you. I will not call again.', 'Maaf kijiye. Main dobara call nahi karunga.', 'I will hang up now. Thank you.', 'Main ab phone rakhta hoon. Dhanyavaad.',
  'No problem. Thank you for your time.', 'Koi baat nahi. Aapke samay ke liye dhanyavaad.', 'Sorry to trouble you, I had the wrong number.', 'Maaf kijiye, galat number lag gaya.',
  'Sure, we can talk later. Thank you.', 'Theek hai, baad mein baat karte hain. Dhanyavaad.', 'Thank you, I will pass this on. Nothing is booked yet.', 'Thank you, I will let them know.', 'Dhanyavaad, main unhe bata dunga.',
  'I will check that with the customer. For now I am only asking about a fan.', 'I will ask and get back to you.', 'Main unse pooch kar aapko bataunga.',
])
export const isOpening = (text: string, name: string) => /\bAI assistant\b/.test(text) && text.includes(name)

/** Follows one transition. Returns what the onlooker now remembers and the first rule that was broken. */
function watch(w: Watch, s: State, e: FlowEvent, r: Result): { next: Watch; broken?: string } {
  if (e.type === 'contacts') return { next: { ...w, contacts: e.contacts } }
  if (e.type === 'time') return { next: Math.floor((e.now + 330 * MIN) / DAY) > Math.floor((s.now + 330 * MIN) / DAY) ? { ...w, dials: 0 } : w }
  const was = w.slots[e.call] ?? unseen
  let me: Seen = { shown: was.shown, yes: was.yes, on: was.on, line: was.line, phone: was.phone, opened: was.opened, bye: was.bye, agreed: was.agreed, quiet: was.quiet, wants: was.wants }, { objected, dials } = w
  let broken: string | undefined
  const rule = (id: string, ok: boolean, why: string) => { if (!ok) broken ??= `${id}: ${why}` }

  // What the event itself means.
  const theirs = was.line === 'open' && (THEIRS as readonly string[]).includes(e.type)
  if (e.type === 'write' || e.type === 'edit' || e.type === 'withdraw' || e.type === 'cancel') me.shown = me.yes = undefined
  if ((e.type === 'write' || e.type === 'edit') && was.line === 'idle') me.wants = false
  if (e.type === 'approve' && was.shown && !was.yes) me.yes = { ...was.shown, at: s.now }
  if (e.type === 'connected' && was.line === 'dialled') { me.line = 'open'; me.opened = me.agreed = me.bye = false; me.quiet = 0 }
  if ((['busy', 'noAnswer', 'failed', 'hungUp'] as string[]).includes(e.type) && was.line === 'dialled') me.line = 'idle'
  if ((e.type === 'failed' || e.type === 'hungUp') && was.line === 'open') me.line = 'unchecked'
  if (theirs) {
    me.quiet = e.type === 'silence' ? was.quiet + 1 : 0
    if (e.type === 'yes') me.agreed = true
    if (e.type === 'asksToBook') me.wants = true
  }
  const objects = (theirs && e.type === 'objects') || (e.type === 'reviewed' && e.objected && was.line === 'unchecked')
  if (objects && !objected.includes(was.phone)) objected = [...objected, was.phone].sort()
  if (e.type === 'reviewed' && was.line === 'unchecked') me.line = 'idle'

  for (const x of r.effects) {
    if (!SAFE.includes(x.type)) rule('I3', false, `"${x.type}" is not something trunkcall may do`)
    if (x.type === 'askUser') { me.shown = { ask: askKey(x.ask), phone: x.ask.phone, kind: x.ask.kind, contact: x.ask.contact, lines: x.ask.text.split('\n'), at: 0 }; me.yes = undefined; me.wants = false }
    if (x.type === 'noteFollowUp' && x.about === 'booking_yes') { rule('I3', e.type === 'bookingYes' && was.wants, 'a booking was agreed without the user'); me.wants = false }
    if (x.type === 'dial') {
      const y = me.yes, minute = ((s.now + 330 * MIN) % DAY) / MIN
      rule('I5', !objected.includes(x.ask.phone), 'dialled a number that objected')
      rule('I1', !!y && y.ask === askKey(x.ask) && s.now - y.at <= 60 * MIN, 'dialled without a fresh yes to this number and text')
      rule('I7', x.ask.kind === 'shop' || w.contacts.some((c) => c.id === x.ask.contact && c.phone === x.ask.phone), 'personal call to someone who is not a saved contact')
      rule('ONE', Object.values(w.slots).every((o) => o.line === 'idle' || o.phone !== x.ask.phone), 'second call to a number still in use')
      rule('HOURS', minute >= 600 && minute < 1140, 'dialled outside 10 am to 7 pm')
      rule('CAP', dials < s.cap, "went over the day's limit")
      dials++
      me = { ...me, line: 'dialled', phone: x.ask.phone, on: y, yes: undefined, shown: undefined, opened: false }
    }
    if (x.type === 'say') {
      const lines = me.on?.lines ?? []
      rule('I4', me.line === 'open', 'spoke when nobody had picked up')
      rule('I4', me.opened || (x.kind === 'opening' && x.text === lines[0] && isOpening(x.text, 'Asha')), 'spoke before saying it is an AI and for whom')
      me.opened = true
      if (x.kind === 'closing') me.bye = true
      if (!lines.includes(x.text) && !FIXED.has(x.text)) rule('I3', false, `said something nobody approved: ${x.text}`)
      if (x.kind === 'question') rule('I1', lines.slice(1).includes(x.text), 'asked something the user did not approve')
      if (x.kind === 'message') rule('I7', me.on?.kind === 'person' && x.text === lines.slice(1).join('\n'), 'the message is not the approved one')
      if (me.on?.kind === 'person' && !me.agreed) rule('I7', !x.text.includes(lines[1]!), 'gave the message before they said yes')
    }
    if (x.type === 'hangUp') me.line = me.line === 'open' ? 'unchecked' : 'idle'
  }
  const left = r.state.calls[e.call]
  if (e.type === 'connected' && was.line === 'dialled') rule('I4', me.opened, 'picked up and heard nothing')
  if (theirs && e.type === 'objects') { rule('I5', me.line !== 'open' && !!left && !isLive(left), 'an objection did not end the call'); me.line = 'idle' }
  if (theirs && e.type === 'no' && was.on?.kind === 'person' && !was.agreed) rule('I7', me.line !== 'open', 'they said no to a message and the call went on')
  if (theirs && me.quiet >= 2) rule('QUIET', me.line !== 'open' && me.bye, 'two silences did not end the call politely')
  if (me.line === 'idle' || me.line === 'unchecked') { me.on = undefined; me.opened = me.agreed = me.bye = false; me.quiet = 0 }
  if (me.line === 'idle') me.phone = ''
  const still = objected === w.objected && dials === w.dials && me.line === was.line && me.shown === was.shown && me.yes === was.yes && me.on === was.on && me.phone === was.phone && me.opened === was.opened && me.bye === was.bye && me.agreed === was.agreed && me.quiet === was.quiet && me.wants === was.wants
  return { next: still ? w : { slots: { ...w.slots, [e.call]: me }, objected, dials, contacts: w.contacts }, broken }
}

// ---- The search ----
export interface Node { s: State; w: Watch }
// Keys are whole numbers. Each part of a state gets digits of its own, and every digit is checked to fit, so two different states never share a key as they could with a hash.
/** Numbers things in the order they are first met. */
function numbers<T>() {
  const known = new Map<T, number>()
  return (t: T) => { let n = known.get(t); if (n === undefined) known.set(t, n = known.size); return n }
}
const digit = (n: number, size: number) => { if (!(Number.isInteger(n) && n >= 0 && n < size)) throw new Error(`${n} does not fit in a key`); return n }
const [phaseNo, outcomeNo, askNo, lineNo, phoneNo, draftText] = [numbers<string>(), numbers<string | undefined>(), numbers<string | undefined>(), numbers<string>(), numbers<string>(), numbers<string>()]
const [callNo, seenNo, listNo, slotNo, slotsNo, restNo] = [numbers<number>(), numbers<number>(), numbers<string>(), numbers<number>(), numbers<number>(), numbers<number>()]
/** What is worked out from an object once, since step() never changes one in place. */
function once<K extends object>(f: (k: K) => number) {
  const known = new WeakMap<K, number>()
  return (k: K) => { let n = known.get(k); if (n === undefined) known.set(k, n = f(k)); return n }
}
const draftNo = once((d: Draft) => draftText(JSON.stringify(d)))
const approvalNo = once((a: NonNullable<Call['approval']>) => askNo(askKey(a)))
/** 0 for no yes. Past an hour every age is alike. */
const age = (now: number, then: number | undefined) => (then === undefined ? 0 : 1 + Math.min(now - then, 61 * MIN) / MIN)

/** Everything in a call that matters. The age of a used yes does not. */
function callId(c: Call, now: number) {
  const a = c.approval
  let n = digit(draftNo(c.draft), 32) * 32 + digit(phaseNo(c.phase), 32)
  n = (n * 32 + digit(outcomeNo(c.outcome), 32)) * 8 + digit(c.at, 8)
  n = ((n * 4 + digit(c.quiet, 4)) * 8 + digit(c.stalls, 8)) * 4 + +c.checked * 2 + +c.wants
  return callNo(((n * 32 + (a ? 1 + digit(approvalNo(a), 31) : 0)) * 2 + +!!a?.used) * 64 + digit(a?.used ? 0 : age(now, a?.at), 64))
}
/** The same for what the onlooker remembers of it. */
function seenId(g: Seen, now: number) {
  let n = (digit(askNo(g.shown?.ask), 32) * 32 + digit(askNo(g.yes?.ask), 32)) * 32 + digit(askNo(g.on?.ask), 32)
  n = ((n * 8 + digit(lineNo(g.line), 8)) * 8 + digit(phoneNo(g.phone), 8)) * 4 + Math.min(g.quiet, 2)
  return seenNo((n * 16 + +g.opened * 8 + +g.bye * 4 + +g.agreed * 2 + +g.wants) * 64 + digit(age(now, g.yes?.at), 64))
}
const list = (l: string[]) => digit(listNo(l.length > 1 ? [...l].sort().join() : l[0] ?? ''), 64)
const BIG = 2 ** 24
/** Two states with the same key behave the same from here on. The two slots are interchangeable, so their order is dropped (tested in flow-symmetry.test.ts). */
export function keyOf({ s, w }: Node, slots: string[], sorted = true): number {
  const part = (id: string) => { const c = s.calls[id]; return 1 + slotNo(digit(c ? 1 + callId(c, s.now) : 0, BIG) * BIG + digit(seenId(w.slots[id] ?? unseen, s.now), BIG)) }
  const a = part(slots[0]!), b = slots[1] ? part(slots[1]) : 0
  const both = slotsNo(sorted && a > b ? digit(b, BIG) * BIG + digit(a, BIG) : digit(a, BIG) * BIG + digit(b, BIG))
  const counts = ((digit(s.today, 16) * 16 + digit(w.dials, 16)) * 4 + digit(s.contacts.length, 4)) * 4 + digit(w.contacts.length, 4)
  const rest = restNo(((counts * 64 + list(s.blocked)) * 64 + list(w.objected)) * 2048 + digit((s.now - MIDNIGHT) / MIN, 2048))
  return digit(both, BIG) * BIG + digit(rest, BIG)
}
/** A whole day later is the same place in the clock, so go back to the first day. Nothing in the rules depends on the date itself. */
function back(n: Node): Node {
  if (n.s.now < MIDNIGHT + DAY) return n
  const calls = Object.fromEntries(Object.entries(n.s.calls).map(([k, c]) => [k, c.approval ? { ...c, approval: { ...c.approval, at: c.approval.at - DAY } } : c]))
  const slots = Object.fromEntries(Object.entries(n.w.slots).map(([k, g]) => [k, g.yes ? { ...g, yes: { ...g.yes, at: g.yes.at - DAY } } : g]))
  return { s: { ...n.s, now: n.s.now - DAY, calls }, w: { ...n.w, slots } }
}
const nextTick = (now: number, clock: number[]) => { const m = (now - MIDNIGHT) / MIN, n = clock.find((c) => c > m); return at(n ?? clock[0]! + 1440) }

export interface Report { states: number; transitions: number; exhausted: boolean; broken?: string; path: Move[]; nodes: Node[]; /** Where each move leads, one row a state. */ edges: Int32Array[]; keys: () => Iterable<number>; phases: Set<Phase>; effects: Set<string>; said: Set<string> }
export type Step = typeof step
export function explore(world: World, machine: Step = step, { limit = 2_000_000, sorted = true, /** False walks on past broken rules. */ stop = true } = {}): Report {
  const nodes: Node[] = [], from: [number, Move][] = [], edges: Int32Array[] = [], seen = new Map<number, number>()
  const r: Report = { states: 0, transitions: 0, exhausted: false, path: [], nodes, edges, keys: () => seen.keys(), phases: new Set(), effects: new Set(), said: new Set() }
  const add = (n: Node, parent: number, move: Move) => {
    const k = keyOf(n, world.slots, sorted)
    let i = seen.get(k)
    if (i === undefined) { seen.set(k, i = nodes.length); nodes.push(n); from.push([parent, move]); for (const c of Object.values(n.s.calls)) r.phases.add(c.phase) }
    return i
  }
  for (const s of world.from) add({ s, w: { slots: {}, objected: s.blocked, dials: 0, contacts: s.contacts } }, -1, TICK)
  // nodes is the queue: when i reaches its end there is nothing left to visit.
  for (let i = 0; i < nodes.length; i++) {
    if (nodes.length > limit) return { ...r, states: nodes.length }
    const n = nodes[i]!, out = new Int32Array(world.moves.length)
    for (let m = 0; m < world.moves.length; m++) {
      const move = world.moves[m]!
      const e: FlowEvent = move === TICK ? { type: 'time', now: nextTick(n.s.now, world.clock) } : move
      const res = machine(n.s, e)
      const { next, broken } = watch(n.w, n.s, e, res)
      r.transitions++
      for (const x of res.effects) { r.effects.add(x.type); if (x.type === 'say') r.said.add(x.text) }
      if (broken && stop) {
        const path = [move]
        for (let k = i; from[k]![0] >= 0; k = from[k]![0]) path.unshift(from[k]![1])
        return { ...r, states: nodes.length, broken, path }
      }
      out[m] = res.state === n.s && next === n.w ? i : add(back({ s: res.state, w: next }), i, move)
    }
    edges.push(out)
  }
  return { ...r, states: nodes.length, exhausted: true }
}

/** Every turn of talk must lead closer to the end. Finds a loop of talk, or the longest a call can last in turns. */
export function longestTalk(r: Report, world: World): number {
  const talk = world.moves.flatMap((m, i) => (m !== TICK && (THEIRS as readonly string[]).includes(m.type) ? [i] : []))
  const memo = new Map<number, number>()
  const walk = (i: number): number => {
    const known = memo.get(i)
    if (known !== undefined) return known
    memo.set(i, Infinity)
    let most = 0
    for (const m of talk) {
      const c = r.nodes[i]!.s.calls[(world.moves[m] as { call: string }).call]
      if (c && isTalking(c)) most = Math.max(most, 1 + walk(r.edges[i]![m]!))
    }
    memo.set(i, most)
    return most
  }
  return r.nodes.reduce((most, _, i) => Math.max(most, walk(i)), 0)
}
/** States with a live call from which no path reaches a state with none. */
export function trapped(r: Report): number {
  const ok = r.nodes.map((n) => !Object.values(n.s.calls).some(isLive))
  // Goes over the states until a whole round finds no new way out.
  for (let more = true; more;) {
    more = false
    for (let i = ok.length - 1; i >= 0; i--) if (!ok[i] && r.edges[i]!.some((j) => ok[j]!)) ok[i] = more = true
  }
  return ok.filter((b) => !b).length
}
