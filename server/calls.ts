/** Real phone calls through Sarvam Voice Agents. Off unless every setting is present. Nothing is dialled without a saved approval that passes mayDial(). */
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { dialable, spokenName, type Lang, type Line, type Question } from '../shared/core.ts'
import { askOf, script, type Draft, type PersonDraft, type ShopDraft } from '../shared/flow.ts'
import { practiceBrief, SCENES, type SceneId } from '../shared/practice.ts'
import { messageLine, type Contact, type Message } from '../shared/person.ts'
import { APPROVAL_LASTS, mayDial, type Approval, type Refusal } from '../shared/rules.ts'
import { objects, voiced } from '../shared/talk.ts'
import { callVoice, his, KABIR, spokenBy, voiceOf, VOICES } from '../shared/voices.ts'
import { contacts } from './contacts.ts'
import { UserError } from './error.ts'
import { addWithin, claim, day, get, hidden, limit, remove, set, unlessOff, use } from './store.ts'

export const NEED = ['SARVAM_AGENT_KEY', 'SARVAM_ORG_ID', 'SARVAM_WORKSPACE_ID', 'SARVAM_APP_ID', 'SARVAM_APP_VERSION', 'SARVAM_CONNECTION_ID', 'SARVAM_AGENT_PHONE', 'CALL_CODE'] as const
const env = (k: (typeof NEED)[number]) => process.env[k]?.trim() ?? ''
export const callsReady = () => NEED.every((k) => env(k))
/** Personal calls use an agent of their own, with no shop questions in it. */
const PERSON = () => ({ id: process.env.SARVAM_PERSON_APP_ID?.trim() ?? '', version: Number(process.env.SARVAM_PERSON_APP_VERSION) })
export const personAgent = () => callsReady() && !!PERSON().id && PERSON().version > 0
/** Saved contacts live on the owner's own computer only. */
export const personReady = () => personAgent() && !process.env.VERCEL
/** An outbound call cannot name a voice, but it can name a committed version of the agent, and each version has its own. "aparna:2,shubh:3" in the settings; the plain version is Kabir. */
export function agentVoices(kind: 'shop' | 'person'): Record<string, number> {
  const [main, more] = kind === 'person' ? [PERSON().version, process.env.SARVAM_PERSON_VOICES] : [Number(env('SARVAM_APP_VERSION')), process.env.SARVAM_VOICES]
  const extra = (more ?? '').split(',').flatMap((x) => { const [id = '', n] = x.trim().split(':'); return VOICES.some((v) => v.id === id) && Number.isInteger(Number(n)) && Number(n) > 0 ? [[id, Number(n)] as const] : [] })
  return { [KABIR]: main, ...Object.fromEntries(extra) }
}
/** Three minutes with the line and tax, in rupees. Most calls cost less, and one nobody answers is free. */
const CALL_COST = 14
export const callCap = () => unlessOff(limit(process.env.CALLS_PER_DAY, 6), 5)
/** The hour, in India, when calling stops. */
export const callUntil = () => limit(process.env.CALL_UNTIL, 19)
export const placedToday = async () => (await get<number>(`calls:${day()}`)) ?? 0

/** Calls cost money and ring real people, so the owner's code is always required. */
export function guard(code: unknown) {
  if (!callsReady()) throw new UserError('Real calling is not set up on this server.', 503)
  const [a, b] = [Buffer.from(String(code ?? '')), Buffer.from(env('CALL_CODE'))]
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UserError('Enter the correct calling code in Settings.', 403)
}

const MONTH = 30 * 86_400, YEARS = 3650 * 86_400
const WHY: Record<Refusal, [string, number]> = {
  not_approved: ['This call was not approved. Approve it first.', 403],
  used: ['That approval was already used for a call. Approve it again to call once more.', 409],
  expired: ['That approval is over an hour old. Approve the call again.', 403],
  changed: ['Something changed after you approved this call. Approve it again.', 403],
  not_a_contact: ['Personal calls go only to contacts you saved.', 403],
  do_not_call: ['They asked not to be called, so trunkcall will not ring this number again.', 403],
  busy: ['A call to this number is still open. Wait for it to finish.', 409],
  hours: ['trunkcall only calls between 10 am and 7 pm India time.', 403],
  cap: ["Today's limit on calls is used up.", 429],
}
const refuse = (r: Refusal): never => { const [why, status] = WHY[r]; throw new UserError(why.replace('7 pm', `${callUntil() - 12} pm`), status) }

/** While testing, the server may be held to a list of numbers. A mistyped list must stop every call, not lift the limit. */
function listed(to: string) {
  const text = process.env.CALL_ONLY?.trim() ?? ''
  const only = text.split(',').map((n) => dialable(n)).filter(Boolean)
  if (text && !only.length) throw new UserError('CALL_ONLY has no full Indian phone number in it. Correct it before calling.', 403)
  if (only.length && !only.includes(to)) throw new UserError('This server may only call its test numbers.', 403)
}
const blockedKey = (phone: string) => `blocked:${hidden(phone)}`
/** Whether this person asked never to be called. */
export const blocked = async (phone: string) => !!(await get(blockedKey(phone)))
const busyKey = (phone: string) => `busy:${hidden(phone)}`

export interface ShopCall { phone: string; shop: string; what: string; questions: Question[]; lang: Lang; name: string; voice?: string; /** Only for a number proven to be the caller's own. */ practice?: SceneId }
export interface PersonCall { contact: string; kind: Message['kind']; text: string; lang: Lang; name: string; voice?: string; /** How a question is answered. */ answer: 'yesno' | 'text' }
type Details = { draft: Draft; what: string; questions: Question[]; person?: Contact; /** A number typed for this one call, not a saved contact. */ typed?: true; /** Whose voice, among those the agent has. */ voice: string }
type Saved = Approval & Details
/** The number and every word, as the state machine in flow.ts sees them, plus what the shop is told the call is about. */
const words = (o: Details) => ({ ...askOf(o.draft), text: `${o.what}\n${askOf(o.draft).text}` })
async function save(o: Details) {
  const phone = askOf(o.draft).phone
  listed(phone)
  if (await get(blockedKey(phone))) refuse('do_not_call')
  const saved: Saved = { id: randomUUID(), at: Date.now(), used: false, ...words(o), ...o }
  await set(`approval:${saved.id}`, saved, APPROVAL_LASTS / 1000)
  return saved.id
}

/** Saves your yes to one call: this number, this opening, these questions. */
export async function approve(o: ShopCall): Promise<{ id: string; opening: string; voice: string }> {
  const phone = dialable(o.phone)
  if (!phone) throw new UserError('That is not a full Indian phone number.')
  if (!o.name) throw new UserError('Say who trunkcall is calling for. It tells every shop.')
  if (!spokenName(o.shop)) throw new UserError('Give the shop a name. trunkcall asks for it first.')
  const { voice: wanted, ...said } = o, voice = callVoice(wanted ?? '', Object.keys(agentVoices('shop')))
  const draft: ShopDraft = { ...said, kind: 'shop', phone, her: voice.her }
  return { id: await save({ voice: voice.id, draft, what: o.what, questions: o.questions }), opening: script(draft)[0]!, voice: voice.name }
}
/** Saves your yes to one personal call: this contact, and these exact words. */
export async function approvePerson(o: PersonCall): Promise<{ id: string; opening: string; message: string }> {
  if (!personReady()) throw new UserError('Personal calls are not set up on this server. See AGENT_PROMPT.md.', 503)
  const person = (await contacts()).find((c) => c.id === o.contact)
  if (!person) return refuse('not_a_contact')
  return savePerson(person, o)
}
/** A personal call to a number typed in for this one call. open.ts decides who may ask for it. */
export async function approveTyped(o: Omit<PersonCall, 'contact'> & { phone: string; to: string }) {
  if (!personAgent()) throw new UserError('Calling people is not set up on this server yet. See AGENT_PROMPT.md.', 503)
  const phone = dialable(o.phone)
  if (!phone || !spokenName(o.to)) throw new UserError('Give their name and a full Indian number.')
  const person = { id: `typed-${randomUUID()}`, name: o.to, phone } as Contact
  return savePerson(person, { ...o, contact: person.id }, true)
}
async function savePerson(person: Contact, o: PersonCall, typed?: true) {
  if (!o.name) throw new UserError('Add your name. The call has to say who it is from.')
  if (!o.text.trim()) throw new UserError('Write the message first.')
  const message = messageLine(o.name, o.kind, o.text, o.lang)
  const voice = callVoice(o.voice ?? '', Object.keys(agentVoices('person')))
  const draft: PersonDraft = { her: voice.her, kind: 'person', phone: person.phone, contact: person.id, name: o.name, lang: o.lang, message }
  const questions: Question[] = o.kind === 'ask' ? [{ id: 'reply', label: 'Reply', kind: o.answer, hi: o.text, en: o.text }] : []
  return { id: await save({ voice: voice.id, draft, what: 'a personal message', questions, person, ...(typed && { typed }) }), opening: script(draft)[0]!, message, voice: voice.name }
}

async function api(base: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://apps.sarvam.ai/api/${base}/${path}`, { ...init, headers: { 'X-API-Key': env('SARVAM_AGENT_KEY'), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20_000) }).catch(() => undefined)
  if (!res) throw new UserError('The calling service did not answer.', 502)
  if (!res.ok) {
    console.error('voice agents', res.status, (await res.text()).slice(0, 300))
    throw Object.assign(new UserError(res.status === 401 || res.status === 403 ? 'The calling service rejected the key.' : res.status === 402 ? 'There is not enough credit for this call.' : 'The calling service refused this request.', 502), { notDialled: res.status < 500, tooMany: res.status === 429 })
  }
  return res.json() as Promise<any>
}

/** Sarvam allows this many calls at once on pay as you go, and rejects any more. */
const LINES = () => limit(process.env.CALL_LINES, 4)
/** A line nobody hands back, because the browser was closed, frees itself after this long. */
const LINE_LASTS = 300
const lineKey = (n: number) => `phoneline:${n}`
const lineNumbers = () => Array.from({ length: LINES() }, (_, i) => i + 1)
const letGo = async (line: number, holder: string) => { if ((await get(lineKey(line))) === holder) await remove(lineKey(line)) }
/** Calls whose browser was closed are checked here, so that finished ones give their line back. */
async function sweep() {
  await Promise.all(lineNumbers().map(async (n) => {
    const id = await get<string>(lineKey(n))
    if (id && !id.startsWith('dialling ')) await checkCall(id).catch(() => {})
  }))
}
const countFree = async () => (await Promise.all(lineNumbers().map((n) => get(lineKey(n))))).filter((v) => v === undefined).length
export async function linesFree(): Promise<number> {
  const n = await countFree()
  if (n) return n
  await sweep()
  return countFree()
}
async function takeLine(holder: string): Promise<number | undefined> {
  for (const last of [false, true]) {
    for (const n of lineNumbers()) if (await claim(lineKey(n), holder, LINE_LASTS)) return n
    if (!last) await sweep()
  }
}
const allBusy = () => Object.assign(new UserError('All the phone lines are busy right now, so nothing was rung. Try again in a minute.', 503), { full: true })
export const isFull = (e: unknown) => !!(e as { full?: boolean }).full

/** Places the approved call. What is said comes from the saved approval, so nothing sent along with this request can change it. */
export async function placeCall(approval: string, until = callUntil(), cap = callCap()): Promise<string> {
  const a = /^[\w-]{36}$/.test(approval) ? await get<Saved>(`approval:${approval}`) : undefined
  if (!a) return refuse('not_approved')
  const { draft, phone } = a
  listed(phone)
  await settle(phone)
  const opening = script(draft)[0]!
  const why = mayDial({ ...a, used: !!(await get(`used:${a.id}`)) }, words(a), {
    contacts: draft.kind !== 'person' ? [] : a.typed ? [a.person!] : await contacts(), blocked: (await get(blockedKey(phone))) ? [phone] : [], busy: (await get(busyKey(phone))) ? [phone] : [], today: await placedToday(), cap, now: new Date(), until,
  })
  if (why) return refuse(why)
  // Only our own fixed Hindi wording may replace it, never the AI's: the opening must say it is an AI, and for whom.
  const firstLine = draft.lang === 'en' ? opening : spokenBy(voiceOf(a.voice), voiced(his(opening)) ?? opening)
  const version = agentVoices(draft.kind)[a.voice]
  if (!version) return refuse('changed')
  // Each of these succeeds for one request only, so two taps, two tabs or two servers still make one call.
  // A line comes first, so an approval that has to wait for one is not used up.
  const holder = `dialling ${randomUUID()}`, line = await takeLine(holder)
  if (!line) throw allBusy()
  const stop = async (r: Refusal) => (await letGo(line, holder), refuse(r))
  if (!(await claim(`used:${a.id}`, true, APPROVAL_LASTS / 1000))) return stop('used')
  if (!(await claim(busyKey(phone), 'dialling', 86_400))) return stop('busy')
  // Counted before dialling, so a crash can never allow extra calls.
  if (!(await addWithin(`calls:${day()}`, 1, cap))) {
    await remove(busyKey(phone))
    return stop('cap')
  }
  await use(CALL_COST)
  const app = { id: draft.kind === 'person' ? PERSON().id : env('SARVAM_APP_ID'), version }
  const { attempt_id } = await api('outbounds', `v1/orgs/${env('SARVAM_ORG_ID')}/workspaces/${env('SARVAM_WORKSPACE_ID')}/outbounds`, {
    method: 'POST',
    body: JSON.stringify({
      app_config: {
        app_id: app.id, app_version: app.version,
        connection_config: { connection_id: env('SARVAM_CONNECTION_ID'), agent_phone_number: env('SARVAM_AGENT_PHONE') },
        agent_variables: draft.kind === 'person' ? { customer: draft.name, contact: a.person!.name, message: draft.message }
          : draft.practice && SCENES[draft.practice].part ? { customer: draft.name, ...practiceBrief(draft.practice, draft.name, a.what) }
          : { customer: draft.name, item: a.what, questions: a.questions.map((q, i) => `${i + 1}. ${q.label}: ${draft.lang === 'en' ? q.en : q.hi}`).join('\n') },
        app_overrides: { initial_bot_message: firstLine, initial_language_name: draft.lang === 'en' ? 'English' : 'Hindi' },
      },
      user_config: { user_phone_number: phone },
    }),
  }).catch(async (e) => {
    // A clear refusal means no phone rang. After a silence we cannot know, so the number stays held for a day.
    if (e.notDialled) await Promise.all([remove(busyKey(phone)), letGo(line, holder)])
    if (!e.tooMany) throw e
    // Sarvam had no line after all. No phone rang, so it does not count and the same approval may be tried again.
    await Promise.all([remove(`used:${a.id}`), addWithin(`calls:${day()}`, -1, Number.MAX_SAFE_INTEGER), use(-CALL_COST)])
    throw allBusy()
  })
  const id = String(attempt_id)
  await set(`call:${id}`, { who: hidden(phone), at: new Date().toISOString(), line, what: a.what, questions: a.questions, app: app.id, ...(draft.kind === 'person' && { message: draft.message }), ...(draft.kind === 'shop' && draft.practice && { practice: true as const }) } satisfies Placed, MONTH)
  await set(busyKey(phone), id, MONTH)
  if ((await get(lineKey(line))) === holder) await set(lineKey(line), id, LINE_LASTS)
  return id
}

/** What the server keeps about a call it placed. Not the number itself, and not what they said. */
interface Placed { who: string; at: string; /** Which phone line it holds. */ line?: number; what: string; questions: Question[]; app: string; /** Set for a personal call. */ message?: string; /** The caller rang their own proven phone. */ practice?: true }
export type CallState = { state: 'calling' } | { state: 'no_answer' } | { state: 'failed'; /** They picked up, but there is no transcript to check. */ unread?: true } | { state: 'ended'; lines: Line[]; seconds: number; objected?: true }

/** Sarvam refreshes this about once a minute, so a finished call shows up slightly late. */
export async function callState(id: string, since: string, app = env('SARVAM_APP_ID')): Promise<CallState> {
  const base = `v1/${env('SARVAM_ORG_ID')}/${env('SARVAM_WORKSPACE_ID')}/${app}`
  const range = new URLSearchParams({ start_datetime: new Date(Date.parse(since) - 300_000).toISOString(), end_datetime: new Date(Date.now() + 60_000).toISOString(), limit: '100', sort_by: 'attempted_at', sort_order: 'desc' })
  const a = (await api('analytics', `${base}/attempts?${range}`)).items?.find((x: any) => x.attempt_id === id)
  const late = Date.now() - Date.parse(since) > 15 * 60_000
  const how = String(a?.connectivity_status ?? '').toLowerCase()
  if (how === 'no_answer' || how === 'busy' || a?.ended_by === 'VOICEMAIL') return { state: 'no_answer' }
  if (how === 'failed' || (late && how !== 'connected')) return { state: 'failed' }
  if (how !== 'connected' || !a.interaction_id || !a.end_datetime) return late ? { state: 'failed', unread: true } : { state: 'calling' }
  const { messages = [] } = await api('analytics', `${base}/transcripts/${a.interaction_id}`)
  messages.sort((x: any, y: any) => (x.turn_id ?? 0) - (y.turn_id ?? 0))
  if (!messages.length) return late ? { state: 'failed', unread: true } : { state: 'calling' }
  const lines: Line[] = messages.filter((m: any) => String(m.content ?? '').trim()).map((m: any) => ({ who: m.role === 'user' ? 'shop' : 'rova', text: String(m.content).slice(0, 500) }))
  return { state: 'ended', seconds: Math.round(a.duration_in_seconds ?? 0), lines, ...(objects(lines) && { objected: true as const }) }
}

/** How a call placed by this server is going. When it ends, an objection is recorded before the number is let go. */
export async function checkCall(id: string): Promise<CallState & { placed: Placed }> {
  const placed = await get<Placed>(`call:${id}`)
  if (!placed) throw new UserError('Unknown call.', 404)
  const now = await callState(id, placed.at, placed.app)
  // "Don't call me again" may be part of the scene, and the person who said it is the one who asked for the call.
  if (now.state === 'ended' && now.objected && !placed.practice) await set(`blocked:${placed.who}`, day(), YEARS)
  // Without a transcript nobody knows whether they objected, so the number stays held.
  const over = now.state === 'ended' || now.state === 'no_answer' || (now.state === 'failed' && !now.unread)
  if (over && (await get(`busy:${placed.who}`)) === id) await remove(`busy:${placed.who}`)
  if (over && placed.line) await letGo(placed.line, id)
  return { ...now, placed }
}
/** If the browser was closed during the last call to this number, that call is checked now. */
async function settle(phone: string) {
  const id = await get<string>(busyKey(phone))
  if (id && id !== 'dialling') await checkCall(id).catch(() => {})
}
