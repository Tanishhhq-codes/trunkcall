import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The server's records live in memory here, so tests never touch the real ones.
let files: Record<string, string> = {}
vi.mock('node:fs', () => ({
  mkdirSync: () => {}, existsSync: (f: string) => f in files, readFileSync: (f: string) => files[f], writeFileSync: (f: string, s: string) => void (files[f] = s),
  renameSync: (a: string, b: string) => { files[b] = files[a]!; delete files[a] },
}))
const { approve, approvePerson, callState, checkCall, guard, placeCall, placedToday } = await import('../server/calls.ts')
const { removeContact, saveContact } = await import('../server/contacts.ts')
const { addWithin, claim } = await import('../server/store.ts')

const call = { phone: '98765 43210', shop: 'Gupta Digital', what: '1TB SSD', lang: 'en' as const, name: 'Asha', questions: [{ id: 'p', label: 'Price', kind: 'money' as const, hi: 'price kitna hai', en: 'what the price is' }] }
const yes = async (o = {}) => (await approve({ ...call, ...o })).id
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** Stands in for Sarvam: counts what was dialled, and lets each test say how a call went. */
let dialled: any[] = [], attempts: any[] = [], talk: any[] = [], dialAnswer = () => json({ attempt_id: `a${dialled.length}` })
const ended = (id: string, said: string) => { attempts = [{ attempt_id: id, connectivity_status: 'connected', interaction_id: 'x', end_datetime: 'z', duration_in_seconds: 41.4 }]; talk = [{ role: 'assistant', content: 'Hello' }, { role: 'user', content: said }] }
beforeEach(() => {
  files = {}; dialled = []; attempts = []; talk = []; dialAnswer = () => json({ attempt_id: `a${dialled.length}` })
  for (const [k, v] of Object.entries({ SARVAM_AGENT_KEY: 'k', SARVAM_ORG_ID: 'org', SARVAM_WORKSPACE_ID: 'ws', SARVAM_APP_ID: 'app', SARVAM_APP_VERSION: '2', SARVAM_CONNECTION_ID: 'conn', SARVAM_AGENT_PHONE: '+918000000000', CALL_CODE: 'secret', CALLS_PER_DAY: '3', CALL_ONLY: '', UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' })) vi.stubEnv(k, v)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    if (url.includes('/outbounds/')) return dialled.push({ url, body: JSON.parse(String(init.body)) }), dialAnswer()
    return json(url.includes('/transcripts/') ? { messages: talk } : { items: attempts })
  }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.useRealTimers(), vi.restoreAllMocks()))

describe('a call needs a saved yes', () => {
  it('sends the documented request, with the AI introduction and the name', async () => {
    expect(await placeCall(await yes())).toBe('a1')
    expect(dialled[0].url).toBe('https://apps.sarvam.ai/api/outbounds/v1/orgs/org/workspaces/ws/outbounds')
    const { user_config, app_config } = dialled[0].body
    expect(user_config).toEqual({ user_phone_number: '+919876543210' })
    expect(app_config).toMatchObject({ app_id: 'app', app_version: 2, connection_config: { connection_id: 'conn', agent_phone_number: '+918000000000' } })
    expect(app_config.app_overrides.initial_bot_message).toMatch(/AI assistant.*calling for Asha.*Gupta Digital/)
  })
  it('refuses a made-up, missing or used approval', async () => {
    for (const bad of ['', 'x', '00000000-0000-4000-8000-000000000000']) await expect(placeCall(bad)).rejects.toThrow(/not approved/)
    const id = await yes()
    await placeCall(id)
    ended('a1', '5,500')
    await checkCall('a1')
    await expect(placeCall(id)).rejects.toThrow(/already used/)
    expect(dialled).toHaveLength(1)
  })
  it('refuses a stale approval, and one tampered with after it was given', async () => {
    const id = await yes()
    const f = Object.keys(files)[0]!
    files[f] = files[f]!.replaceAll('"what":"1TB SSD"', '"what":"2TB SSD"')
    await expect(placeCall(id)).rejects.toThrow(/Something changed/)
    const old = await yes()
    vi.setSystemTime(new Date('2026-12-23T07:00:01Z'))
    await expect(placeCall(old)).rejects.toThrow(/not approved|over an hour/)
    expect(dialled).toHaveLength(0)
  })
  it('will not call for nobody', async () => { await expect(yes({ name: '' })).rejects.toThrow(/who trunkcall is calling for/) })
  it('two taps on the same yes make one call', async () => {
    const id = await yes()
    const r = await Promise.allSettled([placeCall(id), placeCall(id), placeCall(id)])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(dialled).toHaveLength(1)
  })
  it('two approvals for one number never ring it at the same time', async () => {
    const r = await Promise.allSettled([placeCall(await yes()), placeCall(await yes({ what: 'RAM' }))])
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    expect(dialled).toHaveLength(1)
    await expect(placeCall(await yes({ what: 'fan' }))).rejects.toThrow(/still open/)
  })
})

describe('someone who objects', () => {
  it('is never rung again, however the number is written', async () => {
    await placeCall(await yes())
    const waiting = await yes({ phone: '+91 98765 43210' })
    ended('a1', 'Phone mat karo, not interested')
    expect(await checkCall('a1')).toMatchObject({ state: 'ended', objected: true })
    await expect(placeCall(waiting)).rejects.toThrow(/asked not to be called/)
    await expect(yes({ phone: '09876543210' })).rejects.toThrow(/asked not to be called/)
    expect(dialled).toHaveLength(1)
  })
  it('is noticed even if the browser was closed before the call was read', async () => {
    await placeCall(await yes())
    ended('a1', 'Dobara call mat karna')
    await expect(placeCall(await yes({ what: 'RAM' }))).rejects.toThrow(/asked not to be called/)
    expect(dialled).toHaveLength(1)
  })
  it('a call that connected but has no transcript keeps the number held', async () => {
    await placeCall(await yes())
    attempts = [{ attempt_id: 'a1', connectivity_status: 'connected', interaction_id: 'x', end_datetime: 'z' }]
    vi.setSystemTime(new Date('2026-12-23T06:30:00Z'))
    await expect(placeCall(await yes())).rejects.toThrow(/still open/)
  })
  it('an ordinary call lets the number go', async () => {
    await placeCall(await yes())
    ended('a1', 'Haan ji, 5,500')
    expect(await placeCall(await yes({ what: 'RAM' }))).toBe('a2')
  })
})

describe('limits', () => {
  it('stops at the daily limit, even when calls fail', async () => {
    dialAnswer = () => json({}, 400)
    for (let i = 0; i < 3; i++) await expect(placeCall(await yes())).rejects.toThrow(/refused/)
    await expect(placeCall(await yes())).rejects.toThrow(/limit on calls/)
    expect(await placedToday()).toBe(3)
    expect(dialled).toHaveLength(3)
  })
  it('holds the number when it cannot know whether the phone rang', async () => {
    dialAnswer = () => json({}, 500)
    await expect(placeCall(await yes())).rejects.toThrow()
    await expect(placeCall(await yes())).rejects.toThrow(/still open/)
  })
  it('calls only between 10 am and 7 pm India time', async () => {
    for (const [at, ok] of [['04:29', false], ['04:30', true], ['13:29', true], ['13:30', false], ['18:00', false]] as const) {
      files = {}
      vi.setSystemTime(new Date(`2026-12-23T${at}:00Z`))
      const r = placeCall(await yes())
      if (ok) await r
      else await expect(r).rejects.toThrow(/10 am and 7 pm/)
    }
  })
  it('calls until 11 pm on the one day the owner names, and not the next', async () => {
    vi.stubEnv('CALL_UNTIL', '19 2026-12-23:23')
    for (const [at, no] of [['23T17:29', ''], ['23T17:30', '11 pm'], ['24T13:30', '7 pm']] as const) {
      files = {}
      vi.setSystemTime(new Date(`2026-12-${at}:00Z`))
      const r = placeCall(await yes())
      if (no) await expect(r).rejects.toThrow(`10 am and ${no}`)
      else await r
    }
  })
  it('never dials a short code, or a number outside the test list', async () => {
    await expect(yes({ phone: '112' })).rejects.toThrow(/full Indian/)
    const id = await yes()
    vi.stubEnv('CALL_ONLY', '9000000000')
    await expect(placeCall(id)).rejects.toThrow(/test numbers/)
    vi.stubEnv('CALL_ONLY', '98765')
    await expect(placeCall(id)).rejects.toThrow(/CALL_ONLY/)
    expect(dialled).toHaveLength(0)
  })
  it('stops everything when its records are damaged', async () => {
    const id = await yes()
    files[Object.keys(files)[0]!] = '{broken'
    await expect(placeCall(id)).rejects.toThrow(/cannot read its records/)
    expect(dialled).toHaveLength(0)
  })
  it('needs the code and a full setup', () => {
    for (const bad of ['wrong', undefined, '']) expect(() => guard(bad)).toThrow()
    expect(() => guard('secret')).not.toThrow()
    vi.stubEnv('SARVAM_APP_ID', '')
    expect(() => guard('secret')).toThrow(/not set up/)
  })
})

describe('how a call went', () => {
  it('turns a finished call into lines', async () => {
    ended('a1', '5,500')
    expect(await callState('a1', '2026-12-23T06:00:00Z')).toEqual({ state: 'ended', seconds: 41, lines: [{ who: 'rova', text: 'Hello' }, { who: 'shop', text: '5,500' }] })
  })
  it('reports no answer, and waits while a call is running', async () => {
    attempts = [{ attempt_id: 'a1', connectivity_status: 'no_answer' }]
    expect(await callState('a1', '2026-12-23T06:00:00Z')).toEqual({ state: 'no_answer' })
    attempts = []
    expect(await callState('a1', '2026-12-23T05:59:00Z')).toEqual({ state: 'calling' })
    expect(await callState('a1', '2026-12-23T05:00:00Z')).toEqual({ state: 'failed' })
  })
})

describe('records', () => {
  it('a counter never passes its limit, and a claim is given once', async () => {
    const r = await Promise.all(Array.from({ length: 20 }, () => addWithin('n', 3, 10)))
    expect(r.filter(Boolean)).toHaveLength(3)
    expect((await Promise.all(Array.from({ length: 20 }, () => claim('c', 1, 60)))).filter(Boolean)).toHaveLength(1)
  })
  it('keeps no full phone number once a call is over', async () => {
    await placeCall(await yes())
    ended('a1', 'call mat karna')
    await checkCall('a1')
    vi.setSystemTime(new Date('2026-12-23T08:00:00Z'))
    await claim('later', 1, 60)
    expect(Object.values(files).join()).not.toMatch(/9876543210/)
  })
})

describe('a personal call', () => {
  const mom = { id: 'c1', name: 'Sunita', phone: '98765 43210', relation: 'mother' }
  const ask = { contact: 'c1', kind: 'tell' as const, text: "I'll be late.", lang: 'en' as const, name: 'Asha', answer: 'text' as const }
  beforeEach(() => { vi.stubEnv('SARVAM_PERSON_APP_ID', 'person'); vi.stubEnv('SARVAM_PERSON_APP_VERSION', '1'); vi.stubEnv('VERCEL', '') })
  it('goes only to a contact you saved', async () => {
    await expect(approvePerson(ask)).rejects.toThrow(/contacts you saved/)
    await saveContact(mom)
    const { id } = await approvePerson(ask)
    await removeContact('c1')
    await expect(placeCall(id)).rejects.toThrow(/contacts you saved/)
    await saveContact({ ...mom, phone: '9811111111' })
    await expect(placeCall(id)).rejects.toThrow(/contacts you saved/)
    expect(dialled).toHaveLength(0)
  })
  it('carries the approved words exactly, with its own agent and the agreed opening', async () => {
    await saveContact(mom)
    const a = await approvePerson(ask)
    expect(a.message).toBe('Asha says: "I\'ll be late."')
    await placeCall(a.id)
    expect(dialled[0].body.app_config).toMatchObject({ app_id: 'person', app_version: 1, agent_variables: { customer: 'Asha', contact: 'Sunita', message: 'Asha says: "I\'ll be late."' }, app_overrides: { initial_bot_message: "Hi, I'm an AI assistant calling for Asha. Can I give you a message from them?" } })
  })
  it('someone who objects to a personal call is safe from shop calls too', async () => {
    await saveContact(mom)
    await placeCall((await approvePerson(ask)).id)
    ended('a1', 'Do not call me again')
    await checkCall('a1')
    await expect(yes()).rejects.toThrow(/asked not to be called/)
  })
  it('is off on a public host, where contacts are never kept', async () => {
    vi.stubEnv('VERCEL', '1')
    await expect(saveContact(mom)).rejects.toThrow(/your own computer/)
    await expect(approvePerson(ask)).rejects.toThrow(/not set up/)
  })
})
