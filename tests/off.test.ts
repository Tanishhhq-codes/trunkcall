import { afterEach, describe, expect, it, vi } from 'vitest'
import { callCap } from '../server/calls.ts'
import { PER_NUMBER, PER_VISITOR } from '../server/open.ts'
import { cap, visitorCap } from '../server/sarvam.ts'
import { lookAtFunds, use } from '../server/store.ts'

describe('limits on the public site', () => {
  afterEach(() => vi.unstubAllEnvs())
  const set = (vercel: string, limits: string) => { for (const [k, v] of Object.entries({ VERCEL: vercel, LIMITS: limits, DAILY_BUDGET_INR: '25', VISITOR_BUDGET_INR: '5', CALLS_PER_DAY: '6' })) vi.stubEnv(k, v) }
  it('are off, apart from five calls for each number', () => { set('1', ''); expect(Math.min(cap(), visitorCap(), callCap())).toBeGreaterThan(100_000); expect([PER_NUMBER, PER_VISITOR]).toEqual([5, 5]) })
  it('come back with LIMITS=on', () => { set('1', 'on'); expect([cap(), visitorCap(), callCap()]).toEqual([25, 5, 6]) })
  it('stay on anywhere else', () => { set('', ''); expect([cap(), visitorCap(), callCap()]).toEqual([25, 5, 6]) })
})

describe('when the credit gets low', () => {
  afterEach(() => (vi.unstubAllEnvs(), vi.useRealTimers()))
  it('brings small limits back, and a new allowance lifts them', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const later = () => vi.setSystemTime(Date.now() + 6000)
    for (const [k, v] of Object.entries({ VERCEL: '1', LIMITS: '', DAILY_BUDGET_INR: '100', VISITOR_BUDGET_INR: '50', CALLS_PER_DAY: '50', FREE_SPEND_INR: `20 ${Math.random()}`, UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' })) vi.stubEnv(k, v)
    await use(19.9); later(); await lookAtFunds()
    expect(callCap()).toBeGreaterThan(100_000)
    await use(0.1); later(); await lookAtFunds()
    expect([cap(), visitorCap(), callCap()]).toEqual([25, 10, 5])
    vi.stubEnv('FREE_SPEND_INR', `20 ${Math.random()}`); later(); await lookAtFunds()
    expect(cap()).toBeGreaterThan(100_000)
  })
})
