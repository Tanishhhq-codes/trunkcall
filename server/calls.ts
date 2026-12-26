/** Real phone calls through Sarvam Voice Agents. Off unless every setting is present. */
import { timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { callingHours, dialable, openingLine, type Lang, type Line, type Question } from '../shared/core.ts'
import { spoken, STORE, UserError } from './sarvam.ts'

export const NEED = ['SARVAM_AGENT_KEY', 'SARVAM_ORG_ID', 'SARVAM_WORKSPACE_ID', 'SARVAM_APP_ID', 'SARVAM_APP_VERSION', 'SARVAM_CONNECTION_ID', 'SARVAM_AGENT_PHONE', 'CALL_CODE'] as const
const env = (k: (typeof NEED)[number]) => process.env[k]?.trim() ?? ''
export const callsReady = () => NEED.every((k) => env(k))
export const callCap = () => Number(process.env.CALLS_PER_DAY ?? 6)

/** Calls cost money and ring real people, so the owner's code is always required. */
export function guard(code: unknown) {
  if (!callsReady()) throw new UserError('Real calling is not set up on this server.', 503)
  const [a, b] = [Buffer.from(String(code ?? '')), Buffer.from(env('CALL_CODE'))]
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UserError('Enter the correct calling code in Settings.', 403)
}

const FILE = `${STORE}/calls.json`
const day = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)
export function placedToday(): number {
  try {
    const d = JSON.parse(readFileSync(FILE, 'utf8'))
    return d.day === day() ? d.count : 0
  } catch {
    return 0
  }
}

async function api(base: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://apps.sarvam.ai/api/${base}/${path}`, { ...init, headers: { 'X-API-Key': env('SARVAM_AGENT_KEY'), 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20_000) }).catch(() => undefined)
  if (!res) throw new UserError('The calling service did not answer.', 502)
  if (!res.ok) {
    console.error('voice agents', res.status, (await res.text()).slice(0, 300))
    throw new UserError(res.status === 401 || res.status === 403 ? 'The calling service rejected the key.' : res.status === 402 ? 'There is not enough credit for this call.' : 'The calling service refused this request.', 502)
  }
  return res.json() as Promise<any>
}

export async function placeCall(o: { phone: string; what: string; questions: Question[]; lang: Lang; name: string; shop?: string }): Promise<string> {
  const to = dialable(o.phone)
  if (!to) throw new UserError('That is not a full Indian phone number.')
  const listed = process.env.CALL_ONLY?.trim() ?? ''
  const only = listed.split(',').map((n) => dialable(n)).filter(Boolean)
  // A mistyped test number must stop every call, not lift the limit.
  if (listed && !only.length) throw new UserError('CALL_ONLY has no full Indian phone number in it. Correct it before calling.', 403)
  if (only.length && !only.includes(to)) throw new UserError('This server may only call its test numbers.', 403)
  if (!callingHours()) throw new UserError('trunkcall only calls between 9 am and 8 pm.')
  const opening = openingLine(o, o.lang, o.name, o.shop)
  const firstLine = o.lang === 'en' ? opening : await spoken(opening)
  const count = placedToday()
  if (count >= callCap()) throw new UserError(`Today's limit of ${callCap()} calls is used up.`, 429)
  // Counted before dialling, so a crash can never allow extra calls.
  mkdirSync(STORE, { recursive: true })
  writeFileSync(FILE, JSON.stringify({ day: day(), count: count + 1 }))
  const { attempt_id } = await api('outbounds', `v1/orgs/${env('SARVAM_ORG_ID')}/workspaces/${env('SARVAM_WORKSPACE_ID')}/outbounds`, {
    method: 'POST',
    body: JSON.stringify({
      app_config: {
        app_id: env('SARVAM_APP_ID'), app_version: Number(env('SARVAM_APP_VERSION')),
        connection_config: { connection_id: env('SARVAM_CONNECTION_ID'), agent_phone_number: env('SARVAM_AGENT_PHONE') },
        agent_variables: { customer: o.name || 'a customer', item: o.what, questions: o.questions.map((q, i) => `${i + 1}. ${q.label}: ${o.lang === 'en' ? q.en : q.hi}`).join('\n') },
        app_overrides: { initial_bot_message: firstLine, initial_language_name: o.lang === 'en' ? 'English' : 'Hindi' },
      },
      user_config: { user_phone_number: to },
    }),
  })
  return String(attempt_id)
}

export type CallState = { state: 'calling' } | { state: 'no_answer' | 'failed' } | { state: 'ended'; lines: Line[]; seconds: number }

/** Sarvam refreshes this about once a minute, so a finished call shows up slightly late. */
export async function callState(id: string, since: string): Promise<CallState> {
  const base = `v1/${env('SARVAM_ORG_ID')}/${env('SARVAM_WORKSPACE_ID')}/${env('SARVAM_APP_ID')}`
  const range = new URLSearchParams({ start_datetime: new Date(Date.parse(since) - 300_000).toISOString(), end_datetime: new Date(Date.now() + 60_000).toISOString(), limit: '100', sort_by: 'attempted_at', sort_order: 'desc' })
  const a = (await api('analytics', `${base}/attempts?${range}`)).items?.find((x: any) => x.attempt_id === id)
  const late = Date.now() - Date.parse(since) > 15 * 60_000
  const how = String(a?.connectivity_status ?? '').toLowerCase()
  if (how === 'no_answer' || how === 'busy' || a?.ended_by === 'VOICEMAIL') return { state: 'no_answer' }
  if (how === 'failed' || (late && how !== 'connected')) return { state: 'failed' }
  if (how !== 'connected' || !a.interaction_id || !a.end_datetime) return late ? { state: 'failed' } : { state: 'calling' }
  const { messages = [] } = await api('analytics', `${base}/transcripts/${a.interaction_id}`)
  messages.sort((x: any, y: any) => (x.turn_id ?? 0) - (y.turn_id ?? 0))
  if (!messages.length) return late ? { state: 'failed' } : { state: 'calling' }
  return { state: 'ended', seconds: Math.round(a.duration_in_seconds ?? 0), lines: messages.filter((m: any) => String(m.content ?? '').trim()).map((m: any) => ({ who: m.role === 'user' ? 'shop' : 'rova', text: String(m.content).slice(0, 500) })) }
}
