import { recommend, type Shop } from '../shared/core.ts'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { NEUTRAL, rank, type Offer, type Ranked } from '../shared/rank.ts'

type Rank = (offers: Offer[]) => Ranked[]

// Small pools make ties and dominated pairs common. The odd values sit one rounding step apart.
const price = fc.oneof(
  fc.constantFrom(950, 950.0000000000001, 950.0001, 951, 1000, 1200, 48000, 48001),
  fc.integer({ min: 1, max: 200000 }),
  fc.double({ min: 1e-3, max: 1e12, noNaN: true }),
)
const rating = fc.option(fc.oneof(fc.constantFrom(3.9, 4.1, 4.1000000000000005, 4.3, 4.6, 5), fc.double({ min: 1, max: 5, noNaN: true })), { nil: undefined })
const ratings = fc.option(fc.oneof(fc.constantFrom(0, 1, 2, 20, 88, 210), fc.integer({ min: 0, max: 1e6 })), { nil: undefined })
const km = fc.option(fc.oneof(fc.constantFrom(0, 1.2, 1.2000000000000002, 2.4), fc.double({ min: 0, max: 1e6, noNaN: true })), { nil: undefined })
const several = <T extends object>(one: fc.Arbitrary<T>) => fc.array(one, { minLength: 0, maxLength: 10 }).map((all) => all.map((o, i) => ({ ...o, id: `s${i}` })))
const offers = several(fc.record({ price, rating, ratings, km }))
/** Shops in one street: every list has near-equal prices, so rounding ties happen all the time. */
const close = several(fc.record({ price: fc.integer({ min: 0, max: 6 }).map((n) => 48000 + n / 100), rating, ratings, km }))
/** Anything a broken map listing could hold. */
const anyNumber = fc.oneof(fc.constantFrom(NaN, Infinity, -Infinity, 0, -0, -1, 0.5, 4.5, 6, 1e-300, 1e308), fc.double())
const broken = several(fc.record({ price: anyNumber, rating: fc.option(anyNumber, { nil: undefined }), ratings: fc.option(anyNumber, { nil: undefined }), km: fc.option(anyNumber, { nil: undefined }) }))
const lists = fc.oneof(offers, close, broken)

/** Unknown counts as the farthest, so two unknowns are equal. */
const far = (r: Ranked) => r.km ?? Infinity
const dominates = (a: Ranked, b: Ranked) => a.price < b.price && a.b >= b.b && far(a) <= far(b)
const dominance = (f: Rank) => fc.property(lists, (list) => {
  const out = f(list)
  return out.every((a, i) => out.slice(0, i).every((above) => !dominates(a, above)))
})
const steady = (f: Rank) => fc.property(lists.chain((l) => fc.tuple(fc.constant(l), fc.shuffledSubarray(l, { minLength: l.length }))), ([list, mixed]) => {
  expect(f(mixed)).toEqual(f(list))
})
const runs = { numRuns: 3000 }

describe('the order holds for any list', () => {
  it('never puts a cheaper shop, no worse in B and no farther, below the other', () => fc.assert(dominance(rank), runs))
  it('does not depend on the order the shops came in', () => fc.assert(steady(rank), runs))
  it('also holds when the price is equal and B or distance is better', () => fc.assert(fc.property(lists, (list) => {
    const out = rank(list)
    out.forEach((a, i) => out.slice(0, i).forEach((above) => {
      const noWorse = a.price <= above.price && a.b >= above.b && far(a) <= far(above)
      if (noWorse) expect([a.price, a.b, far(a)]).toEqual([above.price, above.b, far(above)])
    }))
  }), runs))
  it('is a total order: every usable shop once, and each one strictly before the next by score, price, B, distance, id', () => fc.assert(fc.property(lists, (list) => {
    const out = rank(list)
    expect(out.map((r) => r.id).sort()).toEqual(list.filter((o) => Number.isFinite(o.price) && o.price > 0).map((o) => o.id).sort())
    const keys = out.map((r) => [-r.score, r.price, -r.b, far(r), r.id] as const)
    const before = (a: (typeof keys)[number], b: (typeof keys)[number]) => { const i = a.findIndex((x, n) => x !== b[n]); return i >= 0 && a[i]! < b[i]! }
    keys.forEach((k, i) => keys.slice(i + 1).forEach((later) => { expect(before(k, later)).toBe(true); expect(before(later, k)).toBe(false) }))
  }), runs))
  it('keeps the score within 0 and 1, equal to its parts, and B within 1 and 5', () => fc.assert(fc.property(lists, (list) => {
    for (const r of rank(list)) {
      expect(r.score >= 0 && r.score <= 1 && r.b >= 1 && r.b <= 5).toBe(true)
      expect(Math.abs(r.score - (r.parts.price + r.parts.rating + r.parts.distance))).toBeLessThan(1e-6)
      expect(r.parts.price >= 0 && r.parts.price <= 0.6 && r.parts.rating >= 0 && r.parts.rating <= 0.25 && r.parts.distance >= 0 && r.parts.distance <= 0.15).toBe(true)
    }
  }), runs))
  it('reports the price and distance it was given, and the B and score of the plain formula', () => fc.assert(fc.property(fc.oneof(offers, close), (list) => {
    const seen = (o: Offer) => (o.rating === undefined ? 0 : (o.ratings ?? 0))
    const stars = list.filter((o) => seen(o) > 0)
    const c = stars.length ? stars.reduce((sum, o) => sum + o.rating!, 0) / stars.length : NEUTRAL
    const least = Math.min(...list.map((o) => o.price))
    for (const r of rank(list)) {
      const o = list.find((x) => x.id === r.id)!
      const b = (seen(o) * (o.rating ?? 0) + 20 * c) / (seen(o) + 20)
      expect([r.price, r.km]).toEqual([o.price, o.km])
      expect(Math.abs(r.b - b)).toBeLessThan(1e-9)
      expect(Math.abs(r.score - (0.6 * (least / o.price) + 0.05 * b + (o.km === undefined ? 0 : 0.15 / (1 + o.km))))).toBeLessThan(1e-6)
    }
  }), runs))
  it('leaves the given list as it was', () => {
    const list = Object.freeze([{ id: 'b', price: 2 }, { id: 'a', price: 1 }].map((o) => Object.freeze(o))) as Offer[]
    expect(rank(list).map((r) => r.id)).toEqual(['a', 'b'])
  })
})

describe('worked by hand', () => {
  it('weighs price, rating and distance', () => {
    // C = (4 + 5) / 2 = 4.5. Near: B = (20×4 + 20×4.5) / 40 = 4.25. Far: B = (60×5 + 20×4.5) / 80 = 4.875.
    // Near: 0.6 + 0.25×0.85 + 0.15/2 = 0.8875. Far: 0.6×0.8 + 0.25×0.975 + 0.15/4 = 0.76125.
    const [near, far] = rank([{ id: 'far', price: 1000, rating: 5, ratings: 60, km: 3 }, { id: 'near', price: 800, rating: 4, ratings: 20, km: 1 }])
    expect([near!.id, near!.b, near!.score]).toEqual(['near', 4.25, 0.8875])
    expect([far!.id, far!.b, far!.score]).toEqual(['far', 4.875, 0.76125])
    expect(near!.parts.price).toBeCloseTo(0.6, 12)
    expect(near!.parts.rating).toBeCloseTo(0.2125, 12)
    expect(near!.parts.distance).toBeCloseTo(0.075, 12)
  })
  it('can put a dearer shop first when it is much nearer', () => {
    // No ratings: 0.25×4/5 = 0.2 each. Near: 0.6×1000/1100 + 0.2 + 0.15 = 0.895455. Cheap: 0.6 + 0.2 + 0.15/10 = 0.815.
    expect(rank([{ id: 'cheap', price: 1000, km: 9 }, { id: 'near', price: 1100, km: 0 }]).map((r) => [r.id, r.score])).toEqual([['near', 0.895455], ['cheap', 0.815]])
  })
  it('lets one review of 5 beat 500 of 4.6 only while the average is high', () => {
    // C = 4.8. One: (5 + 96) / 21 = 4.8095. Many: (2300 + 96) / 520 = 4.6077. With C this high the single review still leads.
    const [a, b] = rank([{ id: 'many', price: 100, rating: 4.6, ratings: 500 }, { id: 'one', price: 100, rating: 5, ratings: 1 }])
    expect([a!.id, b!.id]).toEqual(['one', 'many'])
    // A third shop at 3 stars brings C to 4.2. One: (5 + 84) / 21 = 4.2381. Many: (2300 + 84) / 520 = 4.5846. Now the higher raw rating has the lower B.
    const three = rank([{ id: 'many', price: 100, rating: 4.6, ratings: 500 }, { id: 'one', price: 100, rating: 5, ratings: 1 }, { id: 'low', price: 100, rating: 3, ratings: 500 }])
    expect(three.map((r) => r.id)).toEqual(['many', 'one', 'low'])
    expect(three[0]!.b).toBeCloseTo(4.5846, 4)
    expect(three[1]!.b).toBeCloseTo(4.2381, 4)
  })
  it('gives a shop with no usable rating exactly the average', () => {
    const out = rank([{ id: 'a', price: 10, rating: 4, ratings: 10 }, { id: 'b', price: 10, rating: 3, ratings: 10 }, { id: 'none', price: 10 }, { id: 'zero', price: 10, rating: 5, ratings: 0 }, { id: 'nocount', price: 10, rating: 5 }, { id: 'odd', price: 10, rating: 9, ratings: 50 }])
    expect(out.filter((r) => !['a', 'b'].includes(r.id)).map((r) => r.b)).toEqual([3.5, 3.5, 3.5, 3.5])
  })
  it('uses the neutral average when nobody has a rating', () => expect(rank([{ id: 'a', price: 10 }])[0]).toMatchObject({ b: NEUTRAL, score: 0.8 }))
  it('never rewards an unknown distance', () => {
    const out = rank([{ id: 'unknown', price: 10 }, { id: 'bad', price: 10, km: -3 }, { id: 'far', price: 10, km: 1e9 }])
    expect(out.map((r) => [r.id, r.parts.distance > 0])).toEqual([['far', true], ['bad', false], ['unknown', false]])
  })
  it('breaks a tie by price, then B, then distance, then id', () => {
    // One paisa in a crore changes the score by less than the rounding.
    const tie = rank([{ id: 'a', price: 1e7 + 0.01 }, { id: 'b', price: 1e7 }])
    expect(tie[0]!.score).toBe(tie[1]!.score)
    expect(tie.map((r) => r.id)).toEqual(['b', 'a'])
    expect(rank([{ id: 'x', price: 5, rating: 4, ratings: 10 }, { id: 'y', price: 5, rating: 4.000001, ratings: 10 }]).map((r) => r.id)).toEqual(['y', 'x'])
    expect(rank([{ id: 'x', price: 5, km: 5000 }, { id: 'y', price: 5, km: 4999 }]).map((r) => r.id)).toEqual(['y', 'x'])
    expect(rank([{ id: 'b', price: 5 }, { id: 'a', price: 5 }]).map((r) => r.id)).toEqual(['a', 'b'])
  })
  it('leaves out a price it cannot use', () => expect(rank([0, -5, NaN, Infinity].map((p, i) => ({ id: `${i}`, price: p })))).toEqual([]))
})

// Each change is made to the real file, so these fail if the properties above could not catch it.
describe('a wrong formula is caught', () => {
  const source = readFileSync(new URL('../shared/rank.ts', import.meta.url), 'utf8')
  const changed = (from: string, to: string): Rank => {
    expect(source.split(from).length, `"${from}" must appear once in rank.ts`).toBe(2)
    return new Function(`${stripTypeScriptTypes(source.replace(from, to)).replace(/^export /gm, '')}\nreturn rank`)() as Rank
  }
  /** The seed is fixed, so a wrong formula is found on every run. In fast-check 5 assert gives a promise: without the await nothing would be checked. */
  const caught = async (property: ReturnType<typeof dominance> | ReturnType<typeof steady>) => {
    try { await fc.assert(property as ReturnType<typeof dominance>, { numRuns: 3000, seed: 7 }) } catch (e) { expect(String(e)).toContain('Property failed'); return true }
    return false
  }
  it('the unchanged file passes', async () => {
    const same = changed('cheapest / o.price', 'cheapest / o.price')
    expect([await caught(dominance(same)), await caught(steady(same))]).toEqual([false, false])
  })
  it.each([
    ['dearer scores higher', 'cheapest / o.price', '1 - cheapest / o.price'],
    ['a lower B scores higher', '(b / 5)', '(1 - b / 5)'],
    ['raw stars instead of B', '(b / 5)', '((o.rating ?? 0) / 5)'],
    ['farther scores higher', '1 / (1 + o.km!)', 'o.km! / (1 + o.km!)'],
    ['an unknown distance counts as next door', '(1 + o.km!) : 0', '(1 + o.km!) : 1'],
    ['equal scores ignore the price', 'up(x.price, y.price) || ', ''],
    ['equal scores prefer the dearer', 'up(x.price, y.price)', 'up(y.price, x.price)'],
  ])('dominance fails when %s', async (_, from, to) => expect(await caught(dominance(changed(from, to)))).toBe(true))
  it.each([
    ['the average is added up in the given order', '.sort((x, y) => x - y)', ''],
    ['the id does not settle a tie', ' || up(x.id, y.id)', ''],
  ])('the order test fails when %s', async (_, from, to) => expect(await caught(steady(changed(from, to)))).toBe(true))
})

describe('the pick on the site', () => {
  const Q = [{ id: 'p', label: 'Price', kind: 'money' as const, hi: '', en: '' }]
  const shop = (name: string, price: number, more: Partial<Shop> = {}, by: 'shop' | 'unsure' = 'shop'): Shop => ({ id: name, name, phone: '', picked: true, status: 'answered', lines: [], answer: { p: { value: price, quote: String(price), by } }, ...more })
  const pick = (...shops: Shop[]) => recommend({ id: 'j', what: 'x', search: '', place: '', budget: null, count: 3, questions: Q, shops, createdAt: '' })
  it('can prefer a slightly dearer shop that is nearer and better rated, and says so', () => {
    const r = pick(shop('Far', 1000, { rating: 3.2, ratings: 200, km: 9 }), shop('Near', 1040, { rating: 4.8, ratings: 400, km: 0.3 }))
    expect(r.best?.name).toBe('Near')
    expect(r.why).toMatch(/Near is the best pick at ₹1,040.*Far has the lowest fully confirmed price, ₹1,000/)
    expect(r.why).not.toMatch(/did not confirm/)
  })
  it('never ranks an unconfirmed price, however low', () => expect(pick(shop('Maybe', 1, {}, 'unsure'), shop('Sure', 900)).best?.name).toBe('Sure'))
})
