import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// As in party.test.ts: records live in memory, and Sarvam is a stand-in.
let files: Record<string, string> = {}
vi.mock('node:fs', () => ({
  mkdirSync: () => {}, existsSync: (f: string) => f in files, readFileSync: (f: string) => files[f], writeFileSync: (f: string, s: string) => void (files[f] = s),
  renameSync: (a: string, b: string) => { files[b] = files[a]!; delete files[a] },
}))
vi.mock('node:fs/promises', () => ({ appendFile: async () => {}, mkdir: async () => {}, writeFile: async () => {}, readFile: async () => { throw new Error('none') } }))
const { proveCaller, publicState, ringNow, sendCallerCode, setOpen, ticket } = await import('../server/open.ts')
const { hidden, set } = await import('../server/store.ts')
const { hook, hookSecret } = await import('../server/telegram.ts')

const json = (body: unknown) => new Response(JSON.stringify(body))
const SHOP = '+919876543210'
let dialled = 0, bad = 0
/** Each address has a proven number of its own. */
const ask = (ip: string, o = {}) => ringNow({ mine: `980000000${ip}`, proof: ticket(`own:+91980000000${ip}`), kind: 'shop', phone: SHOP, ticket: ticket(SHOP), to: 'Sharma Stores', name: 'TJ', what: '1TB SSD', questions: [{ id: 'upi', label: 'UPI', kind: 'yesno', hi: 'Kya UPI chalega?', en: 'Do you take UPI?' }], ...o }, ip)

beforeEach(async () => {
  files = {}; dialled = 0; bad = 0
  for (const [k, v] of Object.entries({ SARVAM_API_KEY: 'k', DAILY_BUDGET_INR: '25', SARVAM_AGENT_KEY: 'k', SARVAM_ORG_ID: 'org', SARVAM_WORKSPACE_ID: 'ws', SARVAM_APP_ID: 'app', SARVAM_APP_VERSION: '2', SARVAM_CONNECTION_ID: 'conn', SARVAM_AGENT_PHONE: '+918000000000', CALL_CODE: 'secret', CALLS_PER_DAY: '20', CALL_ONLY: '', PUBLIC_CALLS: '', SARVAM_PERSON_APP_ID: 'papp', SARVAM_PERSON_APP_VERSION: '1', TELEGRAM_BOT_TOKEN: 'tok', TWILIO_ACCOUNT_SID: '', TWILIO_AUTH_TOKEN: '', TWILIO_VERIFY_SID: '', VERCEL: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' })) vi.stubEnv(k, v)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/getMe')) return json({ ok: true, result: { username: 'trunk_bot' } })
    if (url.includes('/v2/systemone')) return json({ answers: { bad: { noul: bad } } })
    if (url.includes('/outbounds/')) return json({ attempt_id: `a${++dialled}` })
    // Every earlier call rang out, so the number is free again.
    return json({ items: Array.from({ length: dialled }, (_, i) => ({ attempt_id: `a${i + 1}`, connectivity_status: 'no_answer' })) })
  }))
  await setOpen('secret', true)
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.useRealTimers()))

it('rings one number five times a day, whoever asks', async () => {
  for (const ip of ['1', '2', '3', '4', '5']) await ask(ip)
  await expect(ask('6')).rejects.toThrow('rung this number enough')
  expect(dialled).toBe(5)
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

const ME = '919812345678', FRIEND = '+919811111111'
const share = async (contact: object, secret = hookSecret()) => ((await hook(secret, { message: { chat: { id: 7, type: 'private' }, from: { id: 7 }, contact } })) as { text: string }).text
const code = async () => /\d{6}/.exec(await share({ phone_number: ME, user_id: 7 }))![0]
const tell = (otp: string, mine = ME) => ringNow({ kind: 'person', phone: FRIEND, to: 'Rahul', name: 'TJ', text: 'I will be late', mine, otp }, '1')

it('rings a friend only for someone who proved their own number on Telegram, once per code', async () => {
  expect((await publicState()).people).toBe(true)
  expect(await sendCallerCode({ mine: ME })).toEqual({ bot: 'https://t.me/trunk_bot?start=code' })
  await expect(tell('123456')).rejects.toThrow('code is not right')
  const c = await code()
  await expect(tell(c, '9800000000')).rejects.toThrow('code is not right')
  await tell(c)
  await expect(tell(c)).rejects.toThrow('code is not right')
  expect(dialled).toBe(1)
})
it('rings again without a new code once a number is proven, up to five calls a day', async () => {
  const again = (proof: string, mine = ME, ip = '1') => ringNow({ kind: 'person', phone: FRIEND, to: 'Rahul', name: 'TJ', text: 'I will be late', mine, proof }, ip)
  await expect(proveCaller({ mine: ME, otp: '123456' })).rejects.toThrow('code is not right')
  const { proof } = await proveCaller({ mine: ME, otp: await code() })
  await expect(again('made-up')).rejects.toThrow('code is not right')
  await expect(again(proof, '9800000000')).rejects.toThrow('code is not right')
  for (const ip of ['1', '2', '3', '4', '5']) await again(proof, ME, ip)
  await expect(again(proof, ME, '6')).rejects.toThrow('5 calls a day')
  expect(dialled).toBe(5)
  vi.setSystemTime(new Date('2026-12-24T06:00:00Z'))
  await expect(again(proof)).rejects.toThrow('code is not right')
})
it('gives a listed number no daily count, but still protects whoever it rings', async () => {
  vi.stubEnv('UNLIMITED_NUMBERS', ME)
  vi.stubEnv('CALLS_PER_DAY', '1')
  const { proof } = await proveCaller({ mine: ME, otp: await code() })
  const ring = (phone: string) => ringNow({ kind: 'person', phone, to: 'Rahul', name: 'TJ', text: 'I will be late', mine: ME, proof }, '1')
  for (let i = 0; i < 5; i++) await ring(FRIEND)
  await expect(ring(FRIEND)).rejects.toThrow('rung this number enough')
  for (let i = 0; i < 6; i++) await ring(`+${ME}`)
  expect(dialled).toBe(11)
  await expect(ask('2', { mine: ME, proof: 'made-up' })).rejects.toThrow('code is not right')
  await expect(ask('2')).rejects.toThrow('limit on calls')
})
it('lets the site admin, once proven, ring at any hour without counts, and nobody else', async () => {
  const { proof } = await proveCaller({ mine: ME, otp: await code() })
  const ring = (p = proof) => ringNow({ kind: 'person', phone: FRIEND, to: 'Rahul', name: 'TJ', text: 'I will be late', mine: ME, proof: p }, '1')
  vi.setSystemTime(new Date('2026-12-22T21:30:00Z')) // 3 am in India
  await expect(ring()).rejects.toThrow('between 10 am')
  vi.stubEnv('ADMIN_NUMBERS', ME)
  vi.stubEnv('CALLS_PER_DAY', '1')
  for (let i = 0; i < 7; i++) await ring()
  expect(dialled).toBe(7)
  await expect(ring('made-up')).rejects.toThrow('code is not right')
  await expect(ask('1')).rejects.toThrow('between 10 am')
  await set(`blocked:${hidden(FRIEND)}`, true, 60)
  await expect(ring()).rejects.toThrow('asked not to be called')
  expect(dialled).toBe(7)
})
it('gives no code for a forwarded contact, a foreign number or a message not from Telegram', async () => {
  expect(await share({ phone_number: ME, user_id: 8 })).toContain('someone else')
  expect(await share({ phone_number: ME })).toContain('someone else')
  expect(await share({ phone_number: '6561234567', user_id: 7 })).toContain('Indian mobile numbers only')
  await expect(share({ phone_number: ME, user_id: 7 }, 'guess')).rejects.toThrow('Not found')
})
it('stops guessing after five tries', async () => {
  const c = await code(), wrong = c === '111111' ? '222222' : '111111'
  for (let i = 0; i < 5; i++) await expect(tell(wrong)).rejects.toThrow('code is not right')
  await expect(tell(c)).rejects.toThrow('code is not right')
  expect(dialled).toBe(0)
})
it('rings a shop only for someone who proved their own number, five times a day from any address', async () => {
  await expect(ask('1', { mine: '', proof: '' })).rejects.toThrow('code is not right')
  await expect(ask('1', { proof: ticket('own:+919800000002') })).rejects.toThrow('code is not right')
  expect(dialled).toBe(0)
  const other = (i: number) => ({ phone: `+91987654320${i}`, ticket: ticket(`+91987654320${i}`), mine: '9800000001', proof: ticket('own:+919800000001') })
  for (let i = 0; i < 5; i++) await ask(`${i}`, other(i))
  await expect(ask('7', other(7))).rejects.toThrow('5 calls a day')
  expect(dialled).toBe(5)
})
it('keeps every call off without a way to check the caller', async () => {
  vi.stubEnv('TELEGRAM_BOT_TOKEN', '')
  expect(await publicState()).toEqual({ open: true, people: false, shops: false })
  await expect(ask('1')).rejects.toThrow('closed')
})
it('rings a visitor’s own phone only when it is the number they proved', async () => {
  const self = (phone: string, otp: string) => ringNow({ kind: 'shop', self: true, phone, to: 'Sharma Store (you)', name: 'TJ', what: 'bike servicing', questions: [{ id: 'p', label: 'Price', kind: 'money', hi: 'kitna', en: 'price' }], mine: ME, otp }, '1')
  await expect(self(ME, '123456')).rejects.toThrow('code is not right')
  const c = await code()
  await expect(self(FRIEND, c)).rejects.toThrow('not the number you proved')
  await self(ME, c)
  expect(dialled).toBe(1)
})
