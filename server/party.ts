/**
 * Party lines: visitors try trunkcall on their own phones, without the owner's calling code.
 * What stands in for the code: each person proves the number is theirs, agrees to one call, and strict limits apply on top of every rule in calls.ts.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { callingHours, cleanPlan, dialable, onlyHeardBack, TRY_UNTIL, type Lang } from '../shared/core.ts'
import { FIRST, PARTY_LASTS, personName, SEATS, shopName, type Party, type Seat, type TryMode } from '../shared/party.ts'
import { approve, blocked, callsReady, checkCall, placeCall } from './calls.ts'
import { UserError } from './error.ts'
import { plan, readTalk } from './read.ts'
import { addWithin, claim, day, get, hidden, lasting, remove, set } from './store.ts'

const env = (k: string) => process.env[k]?.trim() ?? ''
export const tryCap = () => { const n = Number(env('TRY_CALLS_PER_DAY') || 0); return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0 }
/** Off unless the owner sets a daily limit, and never where limits would be forgotten or shared between copies of the server. */
export function tryMode(): TryMode {
  if (!callsReady() || !tryCap() || !lasting()) return 'off'
  if (['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_VERIFY_SID'].every(env)) return 'code'
  return env('CALL_ONLY') && !process.env.VERCEL ? 'listed' : 'off'
}
export const verifying = () => ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_VERIFY_SID'].every(env)
const PER_NUMBER = 2, CODES_PER_NUMBER = 3
const need = () => { const m = tryMode(); if (m === 'off') throw new UserError('Trying it on a real phone is not switched on here.', 503); return m }

/** The seat as the server keeps it. The number itself is held separately, for an hour at most. */
interface Kept extends Seat { key: string; who: string; call?: string; line?: number }
type Room = Omit<Party, 'seats'>
const roomKey = (r: string) => `party:${r}`, seatKey = (r: string, n: string | number) => `seat:${r}:${n}`, phoneKey = (r: string, n: string) => `seatphone:${r}:${n}`, whoKey = (r: string, who: string) => `seatwho:${r}:${who}`
const ALL = Array.from({ length: SEATS }, (_, i) => String(i))
const same = (a: string, b: string) => { const [x, y] = [Buffer.from(a), Buffer.from(b)]; return x.length === y.length && timingSafeEqual(x, y) }

async function room(id: unknown): Promise<Room> {
  const r = typeof id === 'string' && /^[0-9a-f]{16}$/.test(id) ? await get<Room>(roomKey(id)) : undefined
  if (!r) throw new UserError('This line has closed. Lines last one day. Start a new one.', 404)
  return r
}
async function own(r: Room, n: unknown, key: unknown): Promise<Kept> {
  const s = typeof n === 'string' && ALL.includes(n) ? await get<Kept>(seatKey(r.id, n)) : undefined
  if (!s || !same(s.key, String(key ?? ''))) throw new UserError('That is not your place on this line.', 403)
  return s
}

/** Opens a line. With no text it is the ready-made request, which costs nothing. */
export async function open(o: { host: unknown; text: unknown; lang: unknown; today?: unknown }): Promise<{ id: string }> {
  need()
  const host = personName(o.host)
  if (!host) throw new UserError('Add your name, in letters only. The call says who it is for.')
  const text = String(o.text ?? '').trim().slice(0, 300)
  let about = FIRST
  if (text) {
    const raw = await plan(text, o.today)
    const job = raw?.needsCall === false || raw?.message ? null : cleanPlan(raw).job
    if (!job) throw new UserError('Ask for something a shop could answer, such as “bike servicing, price and time”.')
    about = { what: job.what, questions: job.questions.slice(0, 4).map((q, i) => ({ ...q, id: `q${i}` })) }
  }
  const r: Room = { id: randomBytes(8).toString('hex'), host, ...about, lang: (o.lang === 'en' ? 'en' : 'hinglish') as Lang, createdAt: new Date().toISOString() }
  await set(roomKey(r.id), r, PARTY_LASTS)
  return { id: r.id }
}

/** Twilio Verify makes, sends and checks the code, so the code never passes through our records. */
export async function twilio(path: string, form: Record<string, string>): Promise<any> {
  const res = await fetch(`https://verify.twilio.com/v2/Services/${env('TWILIO_VERIFY_SID')}/${path}`, {
    method: 'POST', body: new URLSearchParams(form), signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Basic ${Buffer.from(`${env('TWILIO_ACCOUNT_SID')}:${env('TWILIO_AUTH_TOKEN')}`).toString('base64')}` },
  }).catch(() => undefined)
  if (res?.status === 404 && path === 'VerificationCheck') throw new UserError('That code has expired. Ask for a new one.', 403)
  if (res?.status === 429) throw new UserError('Too many tries for this number. Wait ten minutes.', 429)
  if (!res?.ok) {
    console.error('verify', res?.status)
    throw new UserError('The code could not be sent or checked. Try again in a moment.', 502)
  }
  return res.json()
}
const number = (v: unknown) => { const p = dialable(String(v ?? '')); if (!p) throw new UserError('Enter a full Indian mobile number.'); return p }
/** Whether this number may be rung at all, before a text is sent or a place is taken. */
async function welcome(r: Room, phone: string) {
  if (await blocked(phone)) throw new UserError('trunkcall cannot ring this number.', 403)
  if (await get(whoKey(r.id, hidden(phone)))) throw new UserError('This number is already on the line.', 409)
  if ((await Promise.all(ALL.map((n) => get(seatKey(r.id, n))))).every(Boolean)) throw new UserError(`All ${SEATS} places on this line are taken.`, 409)
}

export async function sendCode(o: { room: unknown; phone: unknown }) {
  if (need() !== 'code') throw new UserError('This server does not send codes.', 400)
  const r = await room(o.room), phone = number(o.phone)
  await welcome(r, phone)
  if (!(await addWithin(`codes:${day()}:${hidden(phone)}`, 1, CODES_PER_NUMBER))) throw new UserError('That is enough codes for this number today.', 429)
  if (!(await addWithin(`codes:${day()}`, 1, tryCap() * 3))) throw new UserError('No more codes can be sent today. Try again tomorrow.', 429)
  await twilio('Verifications', { To: phone, Channel: 'sms' })
}

/** Takes a place on the line: a number proven to be theirs, and a clear yes to being called and written down. Nothing rings yet. */
export async function join(o: { room: unknown; shop: unknown; phone: unknown; code: unknown; agree: unknown }): Promise<{ seat: string; key: string }> {
  const mode = need(), r = await room(o.room), phone = number(o.phone), shop = shopName(o.shop), who = hidden(phone)
  if (!shop) throw new UserError('Give your shop a name, in letters and numbers.')
  if (o.agree !== true) throw new UserError('trunkcall rings you only if you agree to it.', 403)
  await welcome(r, phone)
  if (mode === 'code') {
    const code = String(o.code ?? '').trim()
    if (!/^\d{4,10}$/.test(code)) throw new UserError('Enter the code from the text message.')
    if ((await twilio('VerificationCheck', { To: phone, Code: code })).status !== 'approved') throw new UserError('That code is not right. Check the message and try again.', 403)
  } else if (!env('CALL_ONLY').split(',').some((n) => dialable(n) === phone)) throw new UserError('This server may only call its test numbers.', 403)
  if (!(await claim(whoKey(r.id, who), true, PARTY_LASTS))) throw new UserError('This number is already on the line.', 409)
  const key = randomBytes(16).toString('hex')
  for (const id of ALL) {
    if (!(await claim(seatKey(r.id, id), { id, shop, status: 'new', lines: [], answer: {}, key, who } satisfies Kept, PARTY_LASTS))) continue
    await set(phoneKey(r.id, id), phone, 3600)
    return { seat: id, key }
  }
  await remove(whoKey(r.id, who))
  throw new UserError(`All ${SEATS} places on this line are taken.`, 409)
}

const lineKey = (i: number) => `line:${i}`
const back = (k: string) => addWithin(k, -1, Number.MAX_SAFE_INTEGER)
/** Rings one person who has joined. Every check in calls.ts still applies: hours, do-not-call, one call at a time, the daily limit. */
export async function ring(o: { room: unknown; seat: unknown; key: unknown }) {
  need()
  const r = await room(o.room), s = await own(r, o.seat, o.key), mine = `${r.id}:${s.id}`
  if (!['new', 'no_answer', 'failed'].includes(s.status)) throw new UserError('This call was already made.', 409)
  const phone = await get<string>(phoneKey(r.id, s.id))
  if (!phone) throw new UserError('You joined over an hour ago. Remove yourself and join again.', 403)
  if (!callingHours(new Date(), TRY_UNTIL)) throw new UserError('trunkcall rings phones between 10 am and 10 pm India time.', 403)
  let line = -1
  for (let i = 0; i < SEATS && line < 0; i++) if (await claim(lineKey(i), mine, 1200)) line = i
  if (line < 0) throw new UserError('Every line is in use. Try again in a minute.', 429)
  const mineToday = `try:${day()}:${s.who}`, today = `try:${day()}`
  const spent: string[] = []
  try {
    if (!(await addWithin(mineToday, 1, PER_NUMBER))) throw new UserError(`trunkcall rings a number ${PER_NUMBER} times a day at most.`, 429)
    spent.push(mineToday)
    if (!(await addWithin(today, 1, tryCap()))) throw new UserError('Today’s free calls are used up. You can still practise in the browser.', 429)
    spent.push(today)
    const { id } = await approve({ phone, shop: s.shop, what: r.what, questions: r.questions, lang: r.lang, name: r.host })
    const call = await placeCall(id, TRY_UNTIL)
    await set(seatKey(r.id, s.id), { ...s, status: 'calling', call, line, at: new Date().toISOString(), note: undefined, lines: [], answer: {} } satisfies Kept, PARTY_LASTS)
  } catch (e) {
    // After a silence from the phone service the call may still have gone out, so it stays counted.
    const unsure = !(e instanceof UserError) || (e.status === 502 && !(e as { notDialled?: boolean }).notDialled)
    if (!unsure) await Promise.all([...spent.map(back), remove(lineKey(line))])
    throw e
  }
}

/** Looks at one call that is under way, at most every six seconds however many people are watching, and reads it once when it ends. */
async function follow(r: Room, s: Kept): Promise<Kept> {
  if (s.status !== 'calling' || !s.call || !(await claim(`look:${s.call}`, true, 6))) return s
  const now = await checkCall(s.call).catch((e) => (e instanceof UserError && e.status === 404 ? { state: 'failed' as const } : undefined))
  if (!now || now.state === 'calling') return s
  let next: Kept
  if (now.state === 'no_answer') next = { ...s, status: 'no_answer' }
  else if (now.state === 'failed') next = { ...s, status: 'failed', note: 'The call did not go through.' }
  // They did not want the call: their words are not shown to anyone, and the number is never rung again.
  else if (now.objected) next = { ...s, status: 'refused', seconds: now.seconds }
  else {
    if (!(await claim(`reading:${s.call}`, true, 120))) return s
    const heard = { seconds: now.seconds, lines: now.lines }
    next = await readTalk({ what: r.what, questions: r.questions, lines: now.lines, currency: 'INR' }).then(({ read }) => {
      const f = onlyHeardBack(read, r.questions, now.lines)
      return { ...s, ...heard, status: f.outcome, answer: f.answer }
    }, (e) => ({ ...s, ...heard, status: 'failed' as const, note: `The call finished, but it could not be read. ${e instanceof UserError ? e.message : ''}`.trim() }))
  }
  await set(seatKey(r.id, s.id), next, PARTY_LASTS)
  if (s.line !== undefined && (await get(lineKey(s.line))) === `${r.id}:${s.id}`) await remove(lineKey(s.line))
  return next
}
const shown = ({ id, shop, status, lines, answer, at, seconds, note }: Kept): Seat => ({ id, shop, status, lines, answer, at, seconds, note })
export async function look(id: unknown): Promise<Party> {
  const r = await room(id)
  const seats = (await Promise.all(ALL.map((n) => get<Kept>(seatKey(r.id, n))))).filter((s) => !!s)
  return { ...r, seats: await Promise.all(seats.map(async (s) => shown(await follow(r, s)))) }
}

/** Takes someone and everything they said off the line. */
export async function leave(o: { room: unknown; seat: unknown; key: unknown }) {
  const r = await room(o.room), s = await own(r, o.seat, o.key)
  if (s.status === 'calling') throw new UserError('Your call is still open. Hang up first, then remove it in a minute.', 409)
  await Promise.all([remove(seatKey(r.id, s.id)), remove(phoneKey(r.id, s.id)), remove(whoKey(r.id, s.who))])
}
