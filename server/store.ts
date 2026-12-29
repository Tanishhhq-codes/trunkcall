/**
 * What the server must remember: daily limits, approvals, calls under way and numbers never to ring again.
 * One file on your own computer. On a host that runs several copies, a shared Redis database (Upstash, over HTTPS), so every copy sees the same limits.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { UserError } from './error.ts'

/** Vercel's disk is read-only apart from /tmp, which each running copy keeps for itself. */
export const STORE = process.env.VERCEL ? '/tmp/trunkcall' : '.cache'
const FILE = `${STORE}/store.json`
const DAY = 86_400

const redis = () => {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)?.trim(), token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)?.trim()
  return url && token ? { url, token } : undefined
}
/** Whether limits and records survive a restart and hold across every copy of the server. */
export const lasting = () => !!redis() || !process.env.VERCEL

async function send(...command: (string | number)[]): Promise<any> {
  const { url, token } = redis()!
  const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(command.map(String)), signal: AbortSignal.timeout(5000) }).catch(() => undefined)
  const out: any = await res?.json().catch(() => undefined)
  // Without its records the server cannot know what is allowed, so it stops rather than guesses.
  if (!res?.ok || !out || out.error) {
    console.error('store', res?.status, String(out?.error ?? '').slice(0, 200))
    throw new UserError('trunkcall cannot reach its records right now. Try again in a moment.', 503)
  }
  return out.result
}

/** Windows, a virus scanner or OneDrive can hold a file for a moment. In a test, 21 of 1,500 writes hit that, so wait a little and try again. */
function patiently<T>(run: () => T): T {
  for (let tries = 0; ; tries++) {
    try {
      return run()
    } catch (e) {
      if (tries >= 40 || !['EPERM', 'EBUSY', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)
    }
  }
}
type Entry = { v: unknown; until: number }
/** Read and written in one go, with nothing in between, so two requests cannot interleave. */
function file<T>(change: (d: Record<string, Entry>) => T, write = true): T {
  let d: Record<string, Entry> = {}
  if (existsSync(FILE)) {
    const text = patiently(() => readFileSync(FILE, 'utf8'))
    try {
      d = JSON.parse(text)
    } catch {
      // Starting again from nothing would forget who asked never to be called.
      console.error(`${FILE} is damaged`)
      throw new UserError('The server cannot read its records.', 503)
    }
  }
  for (const [k, e] of Object.entries(d)) if (e.until < Date.now()) delete d[k]
  const out = change(d)
  if (write) {
    mkdirSync(STORE, { recursive: true })
    patiently(() => writeFileSync(`${FILE}.new`, JSON.stringify(d)))
    patiently(() => renameSync(`${FILE}.new`, FILE))
  }
  return out
}
const until = (seconds: number) => Date.now() + seconds * 1000
const key = (k: string) => `trunkcall:${k}`

export async function get<T>(k: string): Promise<T | undefined> {
  if (!redis()) return file((d) => d[k]?.v as T | undefined, false)
  const v = await send('GET', key(k))
  return v === null ? undefined : (JSON.parse(v) as T)
}
export async function set(k: string, v: unknown, seconds: number) {
  if (!redis()) return file((d) => void (d[k] = { v, until: until(seconds) }))
  await send('SET', key(k), JSON.stringify(v), 'EX', seconds)
}
export async function remove(k: string) {
  if (!redis()) return file((d) => void delete d[k])
  await send('DEL', key(k))
}
/** Writes only if nothing is there. True for exactly one of any number of callers at once. */
export async function claim(k: string, v: unknown, seconds: number): Promise<boolean> {
  if (!redis()) return file((d) => (d[k] ? false : ((d[k] = { v, until: until(seconds) }), true)))
  return (await send('SET', key(k), JSON.stringify(v), 'NX', 'EX', seconds)) === 'OK'
}
const ADD = "local v=tonumber(redis.call('GET',KEYS[1]) or '0') if v+tonumber(ARGV[1])>tonumber(ARGV[2]) then return -1 end v=redis.call('INCRBY',KEYS[1],ARGV[1]) redis.call('EXPIRE',KEYS[1],ARGV[3]) return v"
/** Adds a whole number to a counter unless that would pass its limit. False means nothing was added. */
export async function addWithin(k: string, n: number, limit: number, seconds = 2 * DAY): Promise<boolean> {
  // A limit that was mistyped allows nothing.
  if (!Number.isFinite(limit)) return false
  if (!redis()) return file((d) => {
    const v = Number(d[k]?.v ?? 0)
    if (!(v + n <= limit)) return false
    d[k] = { v: v + n, until: until(seconds) }
    return true
  })
  return Number(await send('EVAL', ADD, 1, key(k), n, Math.floor(limit), seconds)) >= 0
}

/** Today's date in India, where the calls are made. Limits start afresh at midnight there. */
export const day = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)
/** A daily limit from the settings. "5 2026-12-27:15" is 5, but 15 on that one day in India. */
/** On the public site the daily limits are off, so nobody testing it is stopped. LIMITS=on brings them back. Five calls a day for each number always stays. */
export const limitsOff = () => !!process.env.VERCEL && process.env.LIMITS?.trim() !== 'on'
const PLENTY = 1_000_000
/** Rupees the site may use before the limits come back by themselves, so the credit never runs dry. A note after the number, such as a date, starts the count again. */
const allowance = () => process.env.FREE_SPEND_INR?.trim() || '680 2026-12-29'
const usedKey = () => `used:${allowance()}`
let low = false, looked = 0
/** Adds to what has been used, in rupees. Give a minus to take it back. */
export const use = (inr: number) => addWithin(usedKey(), Math.ceil(inr * 1000), Number.MAX_SAFE_INTEGER, 400 * DAY)
/** Looks at most every five seconds. Call it before anything that has a limit. */
export async function lookAtFunds() {
  if (!limitsOff() || Date.now() - looked < 5000) return
  const most = parseFloat(allowance())
  low = !(((await get<number>(usedKey())) ?? 0) < most * 1000)
  looked = Date.now()
}
/** This limit, or one nobody will reach while limits are off. Once the credit is low, the limit is back and never above `least`. */
export const unlessOff = (n: number, least = n) => (!limitsOff() ? n : low ? Math.min(n, least) : PLENTY)
export const limit = (text = '', usual: number) => { const [n, date, once] = text.trim().split(/[ :]+/); return Number(date === day() ? once : n || usual) }
/** So that numbers and addresses are not lying about in plain sight. It hides them from a glance, not from someone determined to test every number. */
export const hidden = (s: string) => createHash('sha256').update(`trunkcall ${s}`).digest('hex').slice(0, 32)
