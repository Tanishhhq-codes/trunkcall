import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// As in party.test.ts: records live in memory, and Sarvam is a stand-in.
let files: Record<string, string> = {}
vi.mock('node:fs', () => ({
  mkdirSync: () => {}, existsSync: (f: string) => f in files, readFileSync: (f: string) => files[f], writeFileSync: (f: string, s: string) => void (files[f] = s),
  renameSync: (a: string, b: string) => { files[b] = files[a]!; delete files[a] },
}))
vi.mock('node:fs/promises', () => ({ appendFile: async () => {}, mkdir: async () => {}, writeFile: async () => {}, readFile: async () => { throw new Error('none') } }))
const { ringNow, setOpen, ticket } = await import('../server/open.ts')

const json = (body: unknown) => new Response(JSON.stringify(body))
const SHOP = '+919876543210'
let dialled = 0, bad = 0
const ask = (ip: string, o = {}) => ringNow({ kind: 'shop', phone: SHOP, ticket: ticket(SHOP), to: 'Sharma Stores', name: 'TJ', what: '1TB SSD', questions: [{ id: 'upi', label: 'UPI', kind: 'yesno', hi: 'Kya UPI chalega?', en: 'Do you take UPI?' }], ...o }, ip)

beforeEach(async () => {
  files = {}; dialled = 0; bad = 0
  for (const [k, v] of Object.entries({ SARVAM_API_KEY: 'k', DAILY_BUDGET_INR: '25', SARVAM_AGENT_KEY: 'k', SARVAM_ORG_ID: 'org', SARVAM_WORKSPACE_ID: 'ws', SARVAM_APP_ID: 'app', SARVAM_APP_VERSION: '2', SARVAM_CONNECTION_ID: 'conn', SARVAM_AGENT_PHONE: '+918000000000', CALL_CODE: 'secret', CALLS_PER_DAY: '20', CALL_ONLY: '', PUBLIC_CALLS: '', VERCEL: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' })) vi.stubEnv(k, v)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.includes('/v2/systemone')) return json({ answers: { bad: { noul: bad } } })
    if (url.includes('/outbounds/')) return json({ attempt_id: `a${++dialled}` })
    // Every earlier call rang out, so the number is free again.
    return json({ items: Array.from({ length: dialled }, (_, i) => ({ attempt_id: `a${i + 1}`, connectivity_status: 'no_answer' })) })
  }))
  await setOpen('secret', true)
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.useRealTimers()))

it('rings one number three times a day, whoever asks', async () => {
  for (const ip of ['1', '2', '3']) await ask(ip)
  await expect(ask('4')).rejects.toThrow('rung this number enough')
  expect(dialled).toBe(3)
})
it('never dials a shop with abusive words, an unproven number, or while closed', async () => {
  bad = 0.9
  await expect(ask('1')).rejects.toThrow('will not pass that message on')
  bad = 0
  await expect(ask('1', { ticket: 'made-up' })).rejects.toThrow('fresh search')
  await setOpen('secret', false)
  await expect(ask('1')).rejects.toThrow('closed')
  expect(dialled).toBe(0)
})
