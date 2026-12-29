import { afterEach, describe, expect, it, vi } from 'vitest'
import { callCap } from '../server/calls.ts'
import { PER_NUMBER, PER_VISITOR } from '../server/open.ts'
import { cap, visitorCap } from '../server/sarvam.ts'

describe('limits on the public site', () => {
  afterEach(() => vi.unstubAllEnvs())
  const set = (vercel: string, limits: string) => { for (const [k, v] of Object.entries({ VERCEL: vercel, LIMITS: limits, DAILY_BUDGET_INR: '25', VISITOR_BUDGET_INR: '5', CALLS_PER_DAY: '6' })) vi.stubEnv(k, v) }
  it('are off, apart from five calls for each number', () => { set('1', ''); expect(Math.min(cap(), visitorCap(), callCap())).toBeGreaterThan(100_000); expect([PER_NUMBER, PER_VISITOR]).toEqual([5, 5]) })
  it('come back with LIMITS=on', () => { set('1', 'on'); expect([cap(), visitorCap(), callCap()]).toEqual([25, 5, 6]) })
  it('stay on anywhere else', () => { set('', ''); expect([cap(), visitorCap(), callCap()]).toEqual([25, 5, 6]) })
})
