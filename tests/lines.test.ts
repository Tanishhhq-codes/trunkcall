import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// As in open.test.ts: records live in memory, and Sarvam is a stand-in.
let files: Record<string, string> = {}
vi.mock('node:fs', () => ({
  mkdirSync: () => {}, existsSync: (f: string) => f in files, readFileSync: (f: string) => files[f], writeFileSync: (f: string, s: string) => void (files[f] = s),
  renameSync: (a: string, b: string) => { files[b] = files[a]!; delete files[a] },
}))
vi.mock('node:fs/promises', () => ({ appendFile: async () => {}, mkdir: async () => {}, writeFile: async () => {}, readFile: async () => { throw new Error('none') } }))
const { ringNow, setOpen, ticket } = await import('../server/open.ts')
const { linesFree, placedToday } = await import('../server/calls.ts')
const { exampleOf, IDEAS } = await import('../shared/examples.ts')

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
let dialled = 0, over = new Set<string>(), refuse = 0
const n = (i: number) => String(i).padStart(2, '0')
/** Person i rings shop s from one shared address. */
const ask = (i: number, s = i, ip = 'hostel') => ringNow({ mine: `98000000${n(i)}`, proof: ticket(`own:+9198000000${n(i)}`), kind: 'shop', phone: `+9198765432${n(s)}`, ticket: ticket(`+9198765432${n(s)}`), to: 'Sharma Stores', name: 'TJ', what: '1TB SSD', questions: [{ id: 'upi', label: 'UPI', kind: 'yesno', hi: 'Kya UPI chalega?', en: 'Do you take UPI?' }] }, ip)

beforeEach(async () => {
  files = {}; dialled = 0; over = new Set(); refuse = 0
  for (const [k, v] of Object.entries({ SARVAM_API_KEY: 'k', DAILY_BUDGET_INR: '25', SARVAM_AGENT_KEY: 'k', SARVAM_ORG_ID: 'org', SARVAM_WORKSPACE_ID: 'ws', SARVAM_APP_ID: 'app', SARVAM_APP_VERSION: '2', SARVAM_CONNECTION_ID: 'conn', SARVAM_AGENT_PHONE: '+918000000000', CALL_CODE: 'secret', CALLS_PER_DAY: '50', CALL_UNTIL: '19', CALL_LINES: '', CALL_ONLY: '', UNLIMITED_NUMBERS: '', PUBLIC_CALLS: '', TELEGRAM_BOT_TOKEN: 'tok', TWILIO_ACCOUNT_SID: '', VERCEL: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' })) vi.stubEnv(k, v)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/v2/systemone')) return json({ answers: { bad: { noul: 0 } } })
    if (url.includes('/outbounds/')) return refuse ? json({}, refuse) : json({ attempt_id: `a${++dialled}` })
    return json({ items: [...over].map((attempt_id) => ({ attempt_id, connectivity_status: 'no_answer' })) })
  }))
  await setOpen('secret', true)
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.useRealTimers()))

it('rings four at once, and makes the fifth wait without counting it', async () => {
  for (let i = 1; i <= 4; i++) expect(await ask(i)).toHaveProperty('id')
  for (let k = 0; k < 8; k++) expect(await ask(5)).toEqual({ busy: true })
  expect([dialled, await placedToday(), await linesFree()]).toEqual([4, 4, 0])
  over.add('a2')
  expect(await ask(5)).toHaveProperty('id')
  expect(await ask(6)).toEqual({ busy: true })
  expect(dialled).toBe(5)
})
it('never rings more than four when many people ask in the same moment', async () => {
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => ask(i + 1)))
  expect(r.filter((x) => 'busy' in x)).toHaveLength(8)
  expect([dialled, await placedToday()]).toEqual([4, 4])
  // Those who waited still have all five of their calls.
  const waited = r.findIndex((x) => 'busy' in x) + 1
  for (let i = 0; i < 5; i++) { for (let a = 1; a <= dialled; a++) over.add(`a${a}`); expect(await ask(waited, 20 + i)).toHaveProperty('id') }
  for (let a = 1; a <= dialled; a++) over.add(`a${a}`)
  await expect(ask(waited, 30)).rejects.toThrow('5 calls a day')
})
it('waits when Sarvam itself has no line, and gives everything back', async () => {
  refuse = 429
  for (let k = 0; k < 7; k++) expect(await ask(1)).toEqual({ busy: true })
  expect([await placedToday(), await linesFree()]).toEqual([0, 4])
  refuse = 0
  expect(await ask(1)).toHaveProperty('id')
})
it('gives the line back after a refusal, and after five minutes if nobody asks', async () => {
  refuse = 400
  await expect(ask(1)).rejects.toThrow('refused')
  expect(await linesFree()).toBe(4)
  refuse = 0
  for (let i = 1; i <= 4; i++) await ask(i)
  vi.setSystemTime(new Date('2026-12-23T06:05:01Z'))
  expect(await linesFree()).toBe(4)
})
it('lets twenty-five calls out of one shared address', async () => {
  const ring = async (i: number) => { for (let a = 1; a <= dialled; a++) over.add(`a${a}`); return ask(i) }
  for (let i = 1; i <= 25; i++) expect(await ring(i)).toHaveProperty('id')
  await expect(ring(26)).rejects.toThrow('this internet connection')
  expect(await ask(26, 26, 'elsewhere')).toHaveProperty('id')
})
it('keeps answers only for the examples, never for what someone wrote', () => {
  for (const i of IDEAS) expect(exampleOf(` ${i.toUpperCase()} `)).toBeTruthy()
  expect(exampleOf('1TB SSD under ₹6,000 in Jaipur for Rahul')).toBeUndefined()
})
