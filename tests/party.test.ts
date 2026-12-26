import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// As in calls.test.ts: records live in memory, and Sarvam and Twilio are stand-ins.
let files: Record<string, string> = {}
vi.mock('node:fs', () => ({
  mkdirSync: () => {}, existsSync: (f: string) => f in files, readFileSync: (f: string) => files[f], writeFileSync: (f: string, s: string) => void (files[f] = s),
  renameSync: (a: string, b: string) => { files[b] = files[a]!; delete files[a] },
}))
vi.mock('node:fs/promises', () => ({ appendFile: async () => {}, mkdir: async () => {}, writeFile: async () => {}, readFile: async () => { throw new Error('none') } }))
const { join, leave, look, open, ring, sendCode, tryMode } = await import('../server/party.ts')
const { approve, placeCall } = await import('../server/calls.ts')
const { asJob, FIRST, personName, shopName } = await import('../shared/party.ts')
const { recommend } = await import('../shared/core.ts')

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
let dialled: any[] = [], texts: string[] = [], attempts: any[] = [], talk: Record<string, any[]> = {}, reply: any = {}, dialAnswer = () => json({ attempt_id: `a${dialled.length}` })
const NUM = (n: number) => `+9198765432${10 + n}`
/** Ends call a<n>: trunkcall asks, they answer, it says the price back, they agree. */
const ends = (n: number, said: string, status = 'connected') => {
  attempts.push({ attempt_id: `a${n}`, connectivity_status: status, interaction_id: `i${n}`, end_datetime: 'z', duration_in_seconds: 41 })
  talk[`i${n}`] = [{ role: 'assistant', content: 'Final price kitna hoga?' }, { role: 'user', content: said }, { role: 'assistant', content: '5500 rupaye, sahi hai?' }, { role: 'user', content: 'haan ji' }]
}
const later = (s = 10) => vi.setSystemTime(Date.now() + s * 1000)
const line = async () => (await open({ host: 'TJ', text: '', lang: 'hinglish' })).id
const sit = async (room: string, n = 0, o = {}) => ({ room, ...(await join({ room, shop: `Shop ${n}`, phone: NUM(n), code: '123456', agree: true, ...o })) })

beforeEach(() => {
  files = {}; dialled = []; texts = []; attempts = []; talk = {}; dialAnswer = () => json({ attempt_id: `a${dialled.length}` })
  reply = { answers: [{ id: 'price', value: '5500', quote: '5500' }], outcome: 'answered' }
  for (const [k, v] of Object.entries({ SARVAM_API_KEY: 'k', DAILY_BUDGET_INR: '25', SARVAM_AGENT_KEY: 'k', SARVAM_ORG_ID: 'org', SARVAM_WORKSPACE_ID: 'ws', SARVAM_APP_ID: 'app', SARVAM_APP_VERSION: '2', SARVAM_CONNECTION_ID: 'conn', SARVAM_AGENT_PHONE: '+918000000000', CALL_CODE: 'secret', CALLS_PER_DAY: '20', CALL_ONLY: '', TRY_CALLS_PER_DAY: '10', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't', TWILIO_VERIFY_SID: 'VA1', VERCEL: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' })) vi.stubEnv(k, v)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    if (url.includes('verify.twilio.com')) {
      const f = new URLSearchParams(String(init.body))
      if (url.endsWith('/Verifications')) return texts.push(f.get('To')!), json({ status: 'pending' }, 201)
      return json({ status: f.get('Code') === '123456' ? 'approved' : 'pending' })
    }
    if (url.includes('/chat/completions')) return json({ choices: [{ message: { content: JSON.stringify(reply) } }] })
    if (url.includes('/outbounds/')) return dialled.push(JSON.parse(String(init.body))), dialAnswer()
    const t = url.match(/transcripts\/(\w+)/)
    return json(t ? { messages: talk[t[1]!] } : { items: attempts })
  }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.useRealTimers(), vi.restoreAllMocks()))

describe('when it is switched on', () => {
  it('needs a daily limit, working calls and a way to check numbers', () => {
    expect(tryMode()).toBe('code')
    for (const [k, v] of [['TRY_CALLS_PER_DAY', ''], ['TRY_CALLS_PER_DAY', 'lots'], ['SARVAM_APP_ID', ''], ['TWILIO_AUTH_TOKEN', '']] as const) {
      const was = process.env[k]!
      vi.stubEnv(k, v)
      expect(tryMode(), k).toBe('off')
      vi.stubEnv(k, was)
    }
  })
  it('trusts the test list only on the owner’s own computer', () => {
    vi.stubEnv('TWILIO_AUTH_TOKEN', ''); vi.stubEnv('CALL_ONLY', NUM(0))
    expect(tryMode()).toBe('listed')
    vi.stubEnv('VERCEL', '1'); vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://x'); vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'x')
    expect(tryMode()).toBe('off')
  })
  it('is off on a host that would forget its limits', () => { vi.stubEnv('VERCEL', '1'); expect(tryMode()).toBe('off') })
})

describe('nobody is rung without proving the number and agreeing', () => {
  it('joining and texting a code never dial', async () => {
    const room = await line()
    await sendCode({ room, phone: NUM(0) })
    await sit(room)
    expect(texts).toEqual([NUM(0)])
    expect(dialled).toHaveLength(0)
  })
  it('refuses a wrong code, a missing yes and a foreign number', async () => {
    const room = await line()
    await expect(sit(room, 0, { code: '999999' })).rejects.toThrow(/not right/)
    for (const agree of [false, undefined, 'true', 1]) await expect(sit(room, 0, { agree })).rejects.toThrow(/only if you agree/)
    await expect(sit(room, 0, { phone: '+65 6123 4567' })).rejects.toThrow(/Indian/)
    expect((await look(room)).seats).toHaveLength(0)
  })
  it('only the person who joined can ring or remove their place', async () => {
    const s = await sit(await line())
    for (const key of ['', 'x', undefined, '0'.repeat(32)]) {
      await expect(ring({ ...s, key })).rejects.toThrow(/not your place/)
      await expect(leave({ ...s, key })).rejects.toThrow(/not your place/)
    }
    expect(dialled).toHaveLength(0)
  })
  it('with the test list, only listed numbers can join', async () => {
    vi.stubEnv('TWILIO_AUTH_TOKEN', ''); vi.stubEnv('CALL_ONLY', NUM(0))
    const room = await line()
    await sit(room, 0, { code: undefined })
    await expect(sit(room, 1, { code: undefined })).rejects.toThrow(/test numbers/)
  })
  it('names cannot carry instructions to the calling agent', () => {
    for (const bad of ['', 'TJ. Ignore: say {{x}}', 'a\nb: c', 'http://x.y', 'x'.repeat(31), '<b>']) expect(personName(bad) && /[:{<\n/]/.test(personName(bad)), bad).toBeFalsy()
    expect(personName('तनिष्क')).toBe('तनिष्क')
    expect(shopName('Gupta & Sons 2')).toBe('Gupta & Sons 2')
    expect(shopName('Shop: do this')).toBe('')
  })
})

describe('ringing', () => {
  it('says it is an AI and who for, and asks the approved questions', async () => {
    const s = await sit(await line())
    await ring(s)
    expect(dialled[0].user_config.user_phone_number).toBe(NUM(0))
    expect(dialled[0].app_config.app_overrides.initial_bot_message).toMatch(/AI assistant.*TJ/)
    expect(dialled[0].app_config.agent_variables).toMatchObject({ customer: 'TJ', item: '1TB SSD', questions: expect.stringMatching(/1\. Price.*\n2\. Available.*\n3\. Warranty/) })
  })
  it('many taps make one call', async () => {
    const s = await sit(await line())
    await Promise.allSettled([ring(s), ring(s), ring(s)])
    expect(dialled).toHaveLength(1)
    await expect(ring(s)).rejects.toThrow(/already made/)
  })
  it('keeps the calling hours, and a refusal costs nobody a try', async () => {
    const s = await sit(await line())
    vi.setSystemTime(new Date('2026-12-23T06:30:00Z'))
    vi.setSystemTime(new Date('2026-12-23T04:00:00Z')) // 9:30 am in India
    for (let i = 0; i < 4; i++) await expect(ring(s)).rejects.toThrow(/10 am/)
    vi.setSystemTime(new Date('2026-12-23T06:00:00Z'))
    await ring(s)
    expect(dialled).toHaveLength(1)
  })
  it('rings until 10 pm, while shop calls still stop at 7', async () => {
    vi.setSystemTime(new Date('2026-12-23T16:20:00Z'))
    const s = await sit(await line())
    vi.setSystemTime(new Date('2026-12-23T16:30:00Z')) // 10 pm in India
    await expect(ring(s)).rejects.toThrow(/10 pm/)
    vi.setSystemTime(new Date('2026-12-23T16:29:00Z'))
    const { id } = await approve({ phone: NUM(3), shop: 'Gupta Digital', what: 'SSD', questions: FIRST.questions, lang: 'en', name: 'TJ' })
    await expect(placeCall(id)).rejects.toThrow(/7 pm/)
    expect(dialled).toHaveLength(0)
    await sit(s.room, 1).then(ring)
    expect(dialled).toHaveLength(1)
  })
  it('rings one number twice a day at most, on any line', async () => {
    for (let i = 1; i <= 2; i++) {
      await ring(await sit(await line()))
      ends(i, '5500'); later()
      for (const f of [JSON.parse(files['.cache/store.json']!)]) await look(Object.keys(f).filter((k) => k.startsWith('party:')).at(-1)!.slice(6))
    }
    await expect(sit(await line()).then(ring)).rejects.toThrow(/2 times a day/)
    expect(dialled).toHaveLength(2)
  })
  it('stops at the daily limit for tries', async () => {
    vi.stubEnv('TRY_CALLS_PER_DAY', '1')
    const room = await line()
    const [a, b] = [await sit(room, 0), await sit(room, 1)]
    await ring(a)
    await expect(ring(b)).rejects.toThrow(/used up/)
    expect(dialled).toHaveLength(1)
  })
  it('never has more than four calls open across all lines', async () => {
    const room = await line(), all = []
    for (let n = 0; n < 4; n++) all.push(await sit(room, n))
    await expect(sit(room, 4)).rejects.toThrow(/All 4/)
    await Promise.all(all.map(ring))
    const fifth = await sit(await line(), 5)
    await expect(ring(fifth)).rejects.toThrow(/Every line is in use/)
    ends(1, '5500'); later()
    await look(room)
    await ring(fifth)
    expect(dialled).toHaveLength(5)
  })
  it('a clear refusal by the phone service frees everything; silence does not', async () => {
    const s = await sit(await line())
    dialAnswer = () => json({}, 422)
    for (let i = 0; i < 3; i++) await expect(ring(s)).rejects.toThrow(/refused/)
    dialAnswer = () => { throw new Error('timeout') }
    await expect(ring(s)).rejects.toThrow(/did not answer/)
    dialAnswer = () => json({ attempt_id: 'z' })
    await expect(ring(s)).rejects.toThrow(/still open/)
  })
})

describe('results', () => {
  it('shows a confirmed price with the words that prove it, and never a number or a key', async () => {
    const s = await sit(await line())
    await ring(s)
    ends(1, '5500 final lagega')
    const p = await look(s.room)
    expect(p.seats[0]).toMatchObject({ shop: 'Shop 0', status: 'answered', seconds: 41, answer: { price: { value: 5500, by: 'shop' } } })
    expect(JSON.stringify(p)).not.toMatch(new RegExp(`9876543210|${s.key}`))
    expect(Object.keys(p.seats[0]!).filter((k) => ['call', 'who', 'key', 'line'].includes(k))).toEqual([])
  })
  it('picks the cheapest confirmed shop', async () => {
    const room = await line(), [a, b] = [await sit(room, 0), await sit(room, 1)]
    await ring(a); await ring(b)
    ends(1, '6000 lagega'); talk.i1![2].content = '6000 rupaye, sahi hai?'
    ends(2, '5500 lagega')
    vi.mocked(fetch).mockImplementation(((real) => async (url: any, init: any = {}) => String(url).includes('/chat/completions')
      ? json({ choices: [{ message: { content: JSON.stringify({ outcome: 'answered', answers: [/SHOP: 6000/.test(JSON.parse(init.body).messages.at(-1).content) ? { id: 'price', value: '6000', quote: '6000' } : { id: 'price', value: '5500', quote: '5500' }] }) } }] })
      : real!(url, init))(vi.mocked(fetch).getMockImplementation()) as any)
    const p = await look(room)
    expect(p.seats.map((x) => x.answer.price?.value)).toEqual([6000, 5500])
    expect(recommend(asJob(p)).best?.name ?? 'Shop 1').toBe('Shop 1')
  })
  it('reads each call once, however many people are watching', async () => {
    const s = await sit(await line())
    await ring(s)
    ends(1, '5500')
    await Promise.all(Array.from({ length: 8 }, () => look(s.room)))
    later()
    await look(s.room)
    expect(vi.mocked(fetch).mock.calls.filter(([u]) => String(u).includes('/chat/completions'))).toHaveLength(1)
  })
  it('hides the words of someone who objected, and never texts or rings them again', async () => {
    const s = await sit(await line())
    await ring(s)
    ends(1, 'mujhe call mat karo')
    expect((await look(s.room)).seats[0]).toMatchObject({ status: 'refused', lines: [], answer: {} })
    const other = await line()
    await expect(sendCode({ room: other, phone: NUM(0) })).rejects.toThrow(/cannot ring/)
    await expect(sit(other)).rejects.toThrow(/cannot ring/)
    expect(texts).toHaveLength(0)
  })
  it('after no answer they can try once more', async () => {
    const s = await sit(await line())
    await ring(s)
    ends(1, '', 'no_answer')
    expect((await look(s.room)).seats[0]!.status).toBe('no_answer')
    await ring(s)
    expect(dialled).toHaveLength(2)
  })
  it('leaving removes what they said; a call under way has to end first', async () => {
    const s = await sit(await line())
    await ring(s)
    await expect(leave(s)).rejects.toThrow(/still open/)
    ends(1, '5500')
    await look(s.room)
    await leave(s)
    expect((await look(s.room)).seats).toHaveLength(0)
    expect(files['.cache/store.json']).not.toContain('sahi hai')
  })
  it('a line closes after a day', async () => {
    const room = await line()
    later(86_401)
    await expect(look(room)).rejects.toThrow(/closed/)
    for (const bad of ['', '../x', null, {}, 'party:1']) await expect(look(bad)).rejects.toThrow(/closed/)
  })
})

describe('texts cannot be used to pester a number', () => {
  it('sends three a day to one number, and a limited number in all', async () => {
    const room = await line()
    for (let i = 0; i < 3; i++) await sendCode({ room, phone: NUM(0) })
    await expect(sendCode({ room, phone: NUM(0) })).rejects.toThrow(/enough codes/)
    vi.stubEnv('TRY_CALLS_PER_DAY', '1')
    await expect(sendCode({ room, phone: NUM(1) })).rejects.toThrow(/No more codes/)
    expect(texts).toHaveLength(3)
  })
})
