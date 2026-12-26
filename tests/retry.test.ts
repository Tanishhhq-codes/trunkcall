import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The spending record lives in memory here, so tests never touch the real one.
let ledger = ''
vi.mock('node:fs/promises', () => ({ mkdir: async () => {}, readFile: async () => { if (!ledger) throw new Error('none'); return ledger }, writeFile: async (_: string, s: string) => void (ledger = s) }))
const { askJson } = await import('../server/sarvam.ts')

const replies = (...texts: string[]) => {
  const f = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ choices: [{ message: { content: texts.shift() } }] })))
  vi.stubGlobal('fetch', f)
  return f
}
const spent = () => JSON.parse(ledger).today
beforeEach(() => {
  ledger = ''
  for (const [k, v] of Object.entries({ SARVAM_API_KEY: 'k', DAILY_BUDGET_INR: '1', NODE_ENV: 'production' })) vi.stubEnv(k, v)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.restoreAllMocks()))

describe('an unreadable AI reply', () => {
  it('asks only once when the reply is fine', async () => {
    const f = replies('{"a":1}')
    expect(await askJson('s', 'u', '{}')).toEqual({ a: 1 })
    expect([f.mock.calls.length, spent()]).toEqual([1, 0.15])
  })
  it('is asked for once more, and paid for', async () => {
    const f = replies('{"a": "cut o', '{"a":2}')
    expect(await askJson('s', 'u', '{}')).toEqual({ a: 2 })
    expect([f.mock.calls.length, spent()]).toEqual([2, 0.3])
    expect(f.mock.calls.map(([, init]) => JSON.parse(String(init.body)).temperature)).toEqual([0, 0.3])
  })
  it('gives up after the second', async () => {
    const f = replies('', 'sorry', '{"a":3}')
    await expect(askJson('s', 'u', '{}')).rejects.toThrow('could not make sense')
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('never retries past the daily limit', async () => {
    vi.stubEnv('DAILY_BUDGET_INR', '0.2')
    const f = replies('nope', '{"a":4}')
    await expect(askJson('s', 'u', '{}')).rejects.toThrow('credit limit')
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('does not retry when the service itself refuses', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 500 }))
    vi.stubGlobal('fetch', f)
    await expect(askJson('s', 'u', '{}')).rejects.toThrow('could not finish')
    expect(f).toHaveBeenCalledTimes(1)
  })
})
