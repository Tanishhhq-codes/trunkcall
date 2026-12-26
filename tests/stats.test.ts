import { describe, expect, it } from 'vitest'
import { percentile, ruleOfThree, wilson } from '../shared/stats.ts'

describe('wilson', () => {
  // Worked out from the published formula: (p + z²/2n ± z√(p(1-p)/n + z²/4n²)) / (1 + z²/n).
  it.each([
    [5, 10, 0.2366, 0.7634],
    [81, 263, 0.2553, 0.3662],
    [15, 148, 0.0624, 0.1605],
    [0, 20, 0, 0.1611],
    [1, 29, 0.0061, 0.1718],
    [10, 10, 0.7225, 1],
  ])('%i of %i', (hit, n, low, high) => {
    const w = wilson(hit, n)
    expect(w.low).toBeCloseTo(low, 3)
    expect(w.high).toBeCloseTo(high, 3)
  })
  it('knows nothing from nothing', () => expect(wilson(0, 0)).toEqual({ low: 0, high: 1 }))
  it('never claims certainty from a perfect or an empty score', () => {
    expect(wilson(50, 50).high).toBe(1)
    expect(wilson(50, 50).low).toBeLessThan(1)
    expect(wilson(0, 50).low).toBe(0)
    expect(wilson(0, 50).high).toBeGreaterThan(0)
  })
  it('mirrors itself, and holds the rate it was given', () => {
    for (let n = 1; n <= 60; n++) for (let k = 0; k <= n; k++) {
      const [a, b] = [wilson(k, n), wilson(n - k, n)]
      expect(a.low).toBeCloseTo(1 - b.high, 10)
      expect(a.low).toBeLessThanOrEqual(k / n)
      expect(a.high).toBeGreaterThanOrEqual(k / n)
    }
  })
  it('narrows with more cases and widens with more certainty', () => {
    const width = (w: { low: number; high: number }) => w.high - w.low
    expect(width(wilson(90, 100))).toBeLessThan(width(wilson(9, 10)))
    expect(width(wilson(9, 10, 2.576))).toBeGreaterThan(width(wilson(9, 10)))
  })
})

describe('ruleOfThree', () => {
  it('is 3/n, and never above 1', () => {
    expect(ruleOfThree(100)).toBeCloseTo(0.03, 10)
    expect(ruleOfThree(1500)).toBeCloseTo(0.002, 10)
    expect([0, 1, 2, 3].map(ruleOfThree)).toEqual([1, 1, 1, 1])
  })
  it('is close to the exact bound, 1 - 0.05^(1/n), from 30 on', () => {
    for (const n of [30, 60, 120]) expect(Math.abs(ruleOfThree(n) - (1 - 0.05 ** (1 / n)))).toBeLessThan(0.006)
  })
})

describe('percentile, by nearest rank', () => {
  it('matches the usual worked example', () => {
    const v = [50, 15, 40, 20, 35]
    expect([5, 30, 40, 50, 100].map((p) => percentile(v, p))).toEqual([15, 20, 20, 35, 50])
    expect(v).toEqual([50, 15, 40, 20, 35])
  })
  it('gives p95 of 1 to 100 as 95', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1)
    expect([percentile(v, 50), percentile(v, 95)]).toEqual([50, 95])
  })
  it('handles none, one, and p = 0', () => {
    expect(percentile([], 50)).toBeNull()
    expect(percentile([7], 95)).toBe(7)
    expect(percentile([3, 1, 2], 0)).toBe(1)
  })
})
