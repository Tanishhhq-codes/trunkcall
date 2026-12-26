import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The call counter lives in memory here, so tests never touch the real one.
let file = ''
vi.mock('node:fs', () => ({ mkdirSync: () => {}, readFileSync: () => file, writeFileSync: (_: string, s: string) => void (file = s) }))
const { callState, guard, placeCall } = await import('../server/calls.ts')

const call = { phone: '98765 43210', what: '1TB SSD', lang: 'hinglish' as const, name: 'Asha', questions: [{ id: 'p', label: 'Price', kind: 'money' as const, hi: 'price kitna hai', en: 'what the price is' }] }
const answer = (body: unknown, status = 200) => vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }))

beforeEach(() => {
  file = ''
  for (const [k, v] of Object.entries({ SARVAM_AGENT_KEY: 'k', SARVAM_ORG_ID: 'org', SARVAM_WORKSPACE_ID: 'ws', SARVAM_APP_ID: 'app', SARVAM_APP_VERSION: '2', SARVAM_CONNECTION_ID: 'conn', SARVAM_AGENT_PHONE: '+918000000000', CALL_CODE: 'secret', CALLS_PER_DAY: '2', CALL_ONLY: '' })) vi.stubEnv(k, v)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T06:00:00Z') })
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.useRealTimers()))

describe('real calls', () => {
  it('sends the documented request, with the AI introduction', async () => {
    const f = answer({ attempt_id: 'a1' })
    vi.stubGlobal('fetch', f)
    expect(await placeCall(call)).toBe('a1')
    const [url, init] = f.mock.calls[0]!
    expect(url).toBe('https://apps.sarvam.ai/api/outbounds/v1/orgs/org/workspaces/ws/outbounds')
    const body = JSON.parse(String(init.body))
    expect(body.user_config).toEqual({ user_phone_number: '+919876543210' })
    expect(body.app_config).toMatchObject({ app_id: 'app', app_version: 2, connection_config: { connection_id: 'conn', agent_phone_number: '+918000000000' } })
    expect(body.app_config.app_overrides.initial_bot_message).toMatch(/AI assistant/)
  })
  it('stops at the daily limit, even when calls fail', async () => {
    vi.stubGlobal('fetch', answer({}, 500))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(placeCall(call)).rejects.toThrow()
    await expect(placeCall(call)).rejects.toThrow()
    await expect(placeCall(call)).rejects.toThrow(/limit of 2/)
  })
  it('never dials at night, outside the test list or a short code', async () => {
    const f = answer({ attempt_id: 'a' })
    vi.stubGlobal('fetch', f)
    await expect(placeCall({ ...call, phone: '112' })).rejects.toThrow()
    vi.stubEnv('CALL_ONLY', '9000000000')
    await expect(placeCall(call)).rejects.toThrow(/test numbers/)
    vi.stubEnv('CALL_ONLY', '')
    vi.setSystemTime(new Date('2026-12-23T18:00:00Z'))
    await expect(placeCall(call)).rejects.toThrow(/9 am/)
    expect(f).not.toHaveBeenCalled()
  })
  it('refuses every call when the test number is mistyped', async () => {
    const f = answer({ attempt_id: 'a' })
    vi.stubGlobal('fetch', f)
    vi.stubEnv('CALL_ONLY', '98765')
    await expect(placeCall(call)).rejects.toThrow(/CALL_ONLY/)
    expect(f).not.toHaveBeenCalled()
  })
  it('needs the code and a full setup', () => {
    expect(() => guard('wrong')).toThrow()
    expect(() => guard(undefined)).toThrow()
    expect(() => guard('secret')).not.toThrow()
    vi.stubEnv('SARVAM_APP_ID', '')
    expect(() => guard('secret')).toThrow(/not set up/)
  })
  it('turns a finished call into lines', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [{ attempt_id: 'a1', connectivity_status: 'connected', interaction_id: '20261223/x', end_datetime: '2026-12-23T06:01:00', duration_in_seconds: 41.4 }] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ messages: [{ role: 'assistant', content: 'Namaste' }, { role: 'user', content: '5,500' }] }))))
    expect(await callState('a1', '2026-12-23T06:00:00Z')).toEqual({ state: 'ended', seconds: 41, lines: [{ who: 'rova', text: 'Namaste' }, { who: 'shop', text: '5,500' }] })
  })
  it('reports no answer, and waits while a call is running', async () => {
    vi.stubGlobal('fetch', answer({ items: [{ attempt_id: 'a1', connectivity_status: 'no_answer' }] }))
    expect(await callState('a1', '2026-12-23T06:00:00Z')).toEqual({ state: 'no_answer' })
    vi.stubGlobal('fetch', answer({ items: [] }))
    expect(await callState('a1', '2026-12-23T05:59:00Z')).toEqual({ state: 'calling' })
    expect(await callState('a1', '2026-12-23T05:00:00Z')).toEqual({ state: 'failed' })
  })
})
