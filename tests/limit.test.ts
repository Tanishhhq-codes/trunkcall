import { afterEach, expect, it, vi } from 'vitest'
import { limit } from '../server/store.ts'

afterEach(() => vi.useRealTimers())
it('raises a limit for one day in India, then goes back by itself', () => {
  const at = (t: string) => (vi.useFakeTimers({ toFake: ['Date'], now: new Date(t) }), limit('5 2026-12-27:15', 6))
  expect(at('2026-12-27T18:29:00Z')).toBe(15)
  expect(at('2026-12-27T18:31:00Z')).toBe(5)
  expect(at('2026-12-26T18:29:00Z')).toBe(5)
  expect([limit('25', 8), limit('0', 8), limit(undefined, 8)]).toEqual([25, 0, 8])
})
