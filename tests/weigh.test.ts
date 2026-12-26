import { describe, expect, it } from 'vitest'
import { LIFT, LOWER, weigh } from '../server/read.ts'
import type { Found } from '../shared/core.ts'

const found = (by: 'shop' | 'unsure'): Found => ({ answer: { price: { value: 5500, quote: 'saadhe paanch hazaar', by } }, outcome: 'answered', promise: null, say: '', lang: 'hinglish' })
describe('the second opinion', () => {
  it.each([['shop', LOWER - 0.01, 'unsure'], ['shop', LOWER, 'shop'], ['unsure', LIFT - 0.01, 'unsure'], ['unsure', LIFT, 'shop']] as const)('%s at %s becomes %s', (by, p, now) => expect(weigh(found(by), { price: p }).answer.price!.by).toBe(now))
  it('never adds an answer or changes a value', () => {
    const after = weigh(found('shop'), { price: 1, stock: 1 })
    expect(Object.keys(after.answer)).toEqual(['price']); expect(after.answer.price).toMatchObject({ value: 5500, quote: 'saadhe paanch hazaar' })
  })
  it('changes nothing when Prism has no view', () => expect(weigh(found('shop'), {})).toEqual(found('shop')))
})
