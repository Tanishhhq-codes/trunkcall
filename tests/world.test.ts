import { describe, expect, it } from 'vitest'
import { callable, callBackAt, dialable, openingLine, recommend, show, verify, type Job, type Question } from '../shared/core.ts'
import { CURRENCIES, currencyFor, currencyName, far, money } from '../shared/money.ts'
import { talk } from '../shared/talk.ts'

const price: Question = { id: 'p', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price would be' }
const read = (text: string, value: number, currency: string) => verify({ answers: [{ id: 'p', value: String(value), quote: text }], outcome: 'answered' }, [price], [{ who: 'rova', text: 'Could you tell me what the final price would be?' }, { who: 'shop', text }], 'phone repair', currency).answer.p

describe('money', () => {
  it('is written the way each country writes it', () => {
    expect([money(580000), money(5800, 'USD'), money(45.5, 'GBP'), money(1200, 'JPY')]).toEqual(['₹5,80,000', '$5,800', '£45.50', '¥1,200'])
    expect(money(5, 'nonsense')).toBe('₹5')
    for (const c of CURRENCIES) expect(currencyName(c), c).not.toBe(c)
  })
  it('is guessed from the time zone', () => {
    expect(['Asia/Kolkata', 'Asia/Calcutta', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo', 'America/Toronto', ''].map(currencyFor)).toEqual(['INR', 'INR', 'GBP', 'EUR', 'USD', 'JPY', 'CAD', 'USD'])
  })
  it('distances are in miles only where people use them', () => {
    expect([far(1.6, 'Europe/London'), far(1.6, 'Asia/Kolkata')]).toEqual(['1 mi', '1.6 km'])
  })
  it('a price in the request’s own currency is confirmed, cents included', () => {
    expect(read('It is 45 dollars total', 45, 'USD')).toMatchObject({ value: 45, by: 'shop' })
    expect(read('That will be $45.50', 45.5, 'USD')).toMatchObject({ value: 45.5, by: 'shop' })
    expect(read('It costs 80 euros', 80, 'EUR')).toMatchObject({ value: 80, by: 'shop' })
  })
  it('a price in another currency is never confirmed as this one', () => {
    expect(read('It is 45 dollars total', 45, 'INR')?.by).not.toBe('shop')
    expect(read('It is 500 rupees total', 500, 'USD')?.by).not.toBe('shop')
    expect(read('£80 total', 80, 'USD')?.by).not.toBe('shop')
  })
  it('old requests with no currency stay in rupees', () => {
    const j = { id: 'j', what: 'x', search: '', place: '', budget: null, count: 1, createdAt: '', questions: [price], shops: [{ id: 'a', name: 'A', phone: '', picked: true, status: 'answered', lines: [], answer: { p: { value: 900, quote: '900', by: 'shop' } } }] } as Job
    expect(recommend(j).why).toContain('₹900')
    expect(recommend({ ...j, currency: 'EUR' }).why).toContain('€900')
    expect(show({ value: 9, quote: '', by: 'shop' }, 'money')).toBe('₹9')
  })
})

describe('numbers from other countries', () => {
  it('are never turned into Indian ones', () => {
    for (const n of ['+65 6123 4567', '0065 6123 4567', '+1 415 555 2671', '+44 20 7946 0958', '(+65) 6123 4567', '+977 984 1234567']) expect(dialable(n), n).toBeNull()
    for (const n of ['+91 98765 43210', '0091 98765 43210', '098765 43210', '9876543210', '919876543210']) expect(dialable(n), n).toBe('+919876543210')
  })
  it('a bare number belongs to the country of its request', () => {
    expect(callable({ currency: 'USD' }, '(415) 555-2671')).toBeNull()
    expect(callable({ currency: 'USD' }, '+91 98765 43210')).toBe('+919876543210')
    expect(callable({}, '98765 43210')).toBe('+919876543210')
  })
})

describe('call back later', () => {
  const at = new Date('2026-12-28T15:00:00Z') // 10 am in New York, 8:30 pm in India
  const lines = [{ who: 'shop' as const, text: 'I am busy, call me back at 4 pm' }]
  it('uses the clock on the shop’s own wall', () => {
    expect(callBackAt(lines, at, -300)).toBe('2026-12-28T16:00:00-05:00')
    expect(callBackAt(lines, at)).toBe('2026-12-29T16:00:00+05:30')
  })
})

describe('the opening asks only whether this is the right place', () => {
  const j = { what: 'phone repair', questions: [price], name: 'Asha', answer: {} }
  const after = (lang: 'en' | 'hinglish', text: string) => talk({ ...j, lang }, [{ who: 'rova', text: openingLine(j, lang, 'Asha', 'Sample Repairs') }, { who: 'shop', text }])
  it('says it is an AI and for whom, and asks for no price yet', () => {
    const line = openingLine(j, 'en', 'Asha', 'Sample Repairs')
    expect(line).toMatch(/AI assistant.*Asha.*Am I speaking with Sample Repairs\?$/)
    expect(line).not.toContain('price')
  })
  it('a yes brings one question, a no ends the call as a wrong number', () => {
    for (const t of ['Yes', 'Yes, speaking', 'Yes, go ahead']) expect(after('en', t), t).toMatchObject({ more: true, line: expect.stringContaining('phone repair') })
    for (const t of ['Haan ji', 'Haan boliye', 'जी हाँ']) expect(after('hinglish', t), t).toMatchObject({ more: true, line: expect.stringContaining('final price kitna hoga') })
    for (const t of ['No', 'Nahi ji', 'Wrong number']) expect(after('en', t), t).toMatchObject({ more: false, outcome: 'wrong_number' })
  })
  it('someone who says stop is not asked anything', () => expect(after('en', 'Stop calling me')).toMatchObject({ more: false }))
})
