import { describe, expect, it } from 'vitest'
import { nextLine, openingLine, verify, type Question } from '../shared/core.ts'

const Q: Question[] = [
  { id: 'p', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price is' },
  { id: 's', label: 'Available', kind: 'yesno', hi: 'stock mein hai kya', en: 'whether it is in stock' },
]
const job = { what: '1TB SSD', questions: Q }
const hear = (text: string, raw: object = {}) => verify({ outcome: 'answered', ...raw }, Q, [{ who: 'rova', text: openingLine(job, 'hinglish', 'Asha') }, { who: 'shop', text }], job.what)

describe('a question the customer never answered', () => {
  it.each([
    'Kitne piece chahiye?', 'kitne piece', 'Kaunsi company ka chahiye', 'Kaun sa size?', 'Laptop ke liye ya desktop ke liye?', 'Kab tak chahiye aapko', 'Budget kitna hai?', 'Delivery chahiye?', 'Samsung chalega?',
    'Stock mein hai. Kitne chahiye', 'कितने पीस चाहिए', 'कौन सा ब्रांड चाहिए?', 'Tum kaun ho, aur kitne piece chahiye?',
  ])('%s', (text) => {
    const f = hear(text, { say: 'Ji, do piece Samsung ke chahiye. Final price kitna hoga?' })
    expect(f.asked).toBeTruthy()
    expect(f.say).toMatch(/^Ye main customer se pooch kar bataunga\./)
    expect(f.say).not.toMatch(/do piece|Samsung/)
    expect(f.say).toMatch(/final price kitna hoga/)
  })
  it('answers in English when the shop speaks English', () => {
    const f = hear('How many pieces do you need?', { say: 'Two pieces please.' })
    expect(f.say).toMatch(/^I will check that with the customer\./)
    expect(f.say).not.toMatch(/two/i)
  })
  it('uses the model to spot a question the words alone do not show, but only if the shop said it', () => {
    expect(hear('Samsung chahiye ya Crucial', { asked: 'Samsung chahiye ya Crucial', say: 'Samsung.' }).say).toMatch(/customer se pooch kar/)
    expect(hear('5800 lagega', { asked: 'kitne piece', say: 'Achha ji.' }).asked).toBeUndefined()
  })
  it('leaves ordinary talk to the model', () => {
    for (const text of ['Tum kaun ho?', 'Tum robot ho kya?', 'Hello?', '5800 ka hai, theek hai?', 'Stock mein hai na?', 'Phir se boliye?', '5800 lagega', 'Koi bhi company, kaunsa bhi lo 5800 ka hai', 'Aur kuch?'])
      expect(hear(text, { say: 'Achha ji.' }).asked, text).toBeUndefined()
  })
  it('looks only at the latest turn', () => {
    const f = verify({ outcome: 'answered', say: 'Theek hai ji.' }, Q, [{ who: 'shop', text: 'Kitne piece?' }, { who: 'rova', text: 'Pooch kar bataunga.' }, { who: 'shop', text: '5800 lagega' }], job.what)
    expect(f.asked).toBeUndefined()
  })
  it('still says it will check when everything else is answered', () => {
    const f = hear('5800, stock hai. Kitne piece chahiye?', { answers: [{ id: 'p', value: '5800', quote: '5800' }, { id: 's', value: 'yes', quote: 'stock hai' }] })
    const { line, more } = nextLine(job, f, 1)
    expect(more).toBe(false)
    expect(line).toMatch(/customer se pooch kar bataunga.*kuch book nahi/)
  })
  it('does not ask again about what it already knows', () => {
    const f = hear('Kitne piece?')
    const { line, more } = nextLine(job, { ...f, answer: { p: { value: 5800, quote: '5800', by: 'shop' } } }, 1)
    expect(more).toBe(true)
    expect(line).toMatch(/stock mein hai kya/)
    expect(line).not.toMatch(/final price/)
  })
})

describe('the opening line', () => {
  it('says Trunk Call, that it is an AI, and for whom', () => {
    expect(openingLine(job, 'hinglish', 'Asha')).toMatch(/^Namaste, main Trunk Call app se ek AI assistant bol raha hoon, Asha ki taraf se\. /)
    expect(openingLine(job, 'en', '')).toMatch(/^Hello, this is an AI assistant from the Trunk Call app, calling for a customer\. /)
  })
})
