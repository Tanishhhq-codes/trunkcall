import { describe, expect, it } from 'vitest'
import type { Line } from '../shared/core.ts'
import { personalOpening } from '../shared/flow.ts'
import { hear, matches, messageLine, personResult, type Contact } from '../shared/person.ts'
import { voiced } from '../shared/talk.ts'

const c = (id: string, name: string, relation = ''): Contact => ({ id, name, relation, phone: '+919876543210' })
const people = [c('1', 'Sunita Verma', 'mother'), c('2', 'Rahul Sharma', 'friend'), c('3', 'Rahul Gupta', 'cousin'), c('4', 'Amit', 'brother')]
const who = (to: string) => matches(people, to).map((x) => x.id)

describe('who you mean', () => {
  it('knows a relation in any of its words', () => { for (const t of ['Mom', 'mummy', 'my mom', 'meri maa', 'मम्मी']) expect(who(t), t).toEqual(['1']) })
  it('finds everyone a first name could mean, so it has to ask', () => expect(who('Rahul')).toEqual(['2', '3']))
  it('a full name settles it', () => expect(who('rahul gupta')).toEqual(['3']))
  it('never guesses someone you did not add', () => { for (const t of ['Priya', 'Dad', '', 'Ra', 'Amitabh']) expect(who(t), t).toEqual([]) })
})

describe('the message', () => {
  it('is your exact words, quoted, and says who they are from', () => {
    expect(messageLine('Asha', 'tell', "I'll be late.", 'en')).toBe('Asha says: "I\'ll be late."')
    expect(messageLine('Asha', 'ask', 'Kal aa rahe ho?', 'hinglish')).toBe('Asha ne poocha hai: "Kal aa rahe ho?"')
  })
  it('opens in the agreed words, with a Hindi voice of its own', () => {
    expect(personalOpening('Asha', 'en')).toBe("Hi, I'm an AI assistant calling for Asha. Can I give you a message from them?")
    expect(voiced(personalOpening('Asha', 'hinglish'))).toMatch(/AI assistant हूँ, Asha की तरफ़ से/)
  })
})

describe('what they say', () => {
  it.each([
    ['Haan boliye', 'yes'], ['Yes please', 'yes'], ['Nahi, abhi nahi', 'no'], ['No thanks', 'no'], ['Dobara call mat karna', 'objects'], ['Stop calling me', 'objects'],
    ['Wrong number', 'wrongNumber'], ['Shaam ko call karna', 'callLater'], ['Tum robot ho kya?', 'who'], ['Kaun bol raha hai?', 'who'], ['Kitne baje aana hai?', 'asks'], ['Main kal aaungi', 'answer'],
  ])('%s is %s', (text, kind) => expect(hear(text)).toBe(kind))
})

describe('the report', () => {
  const M = messageLine('Asha', 'ask', 'Are you coming tomorrow?', 'en')
  const talk = (...said: string[]): Line[] => said.map((text, i) => ({ who: i % 2 ? 'shop' : 'rova', text }))
  it('keeps their exact words, and what they asked back', () => {
    const r = personResult(talk('Hi', 'Yes', M, 'I think so. What time should I come?'), M, { reply: { value: 'Yes', quote: 'I think so', by: 'unsure' } })
    expect(r).toMatchObject({ outcome: 'answered', delivered: true, words: ['I think so. What time should I come?'], asks: ['What time should I come?'], reply: { by: 'unsure' } })
  })
  it('says so when your words were changed or never spoken', () => {
    expect(personResult(talk('Hi', 'Yes', 'Asha wants to know if you will come.', 'Yes'), M, { reply: { value: 'Yes', quote: 'Yes', by: 'shop' } })).toMatchObject({ delivered: false })
    expect(personResult(talk('Hi', 'Yes', 'Something else', 'Yes'), M, { reply: { value: 'Yes', quote: 'Yes', by: 'shop' } }).reply).toBeUndefined()
  })
  const MOM = messageLine('TJ', 'ask', 'Mummy, aaj khane mein kya banaya hai? Ready hai ya nahi?', 'hinglish')
  it('says which part was heard when they talk over it', () => {
    const r = personResult(talk('Hi', 'haan bolo', 'TJ ne poocha hai: "Mummy, aaj khane mein kya banaya', 'गाजर मटर की सब्जी', 'Dhanyavaad'), MOM)
    expect(r).toMatchObject({ outcome: 'answered', delivered: false, words: ['गाजर मटर की सब्जी'], partly: { said: 'Mummy, aaj khane mein kya banaya', unsaid: 'hai? Ready hai ya nahi?' } })
  })
  it('counts it as passed on when the rest was said in a second turn', () => {
    const r = personResult(talk('Hi', 'haan', 'TJ ne poocha hai: "Mummy, aaj khane mein kya banaya hai?', 'gajar matar', 'Ready hai ya nahi?', 'haan ready hai'), MOM)
    expect(r).toMatchObject({ delivered: true, words: ['gajar matar', 'haan ready hai'] })
    expect(r.partly).toBeUndefined()
  })
  it('does not call a few stray words a part of the message', () => expect(personResult(talk('Hi', 'haan', 'Mummy, kaise ho?', 'theek'), MOM).partly).toBeUndefined())
  it('tells a refusal to hear it from an objection', () => {
    expect(personResult(talk('Hi', 'No, not now', 'No problem.'), M).outcome).toBe('declined')
    expect(personResult(talk('Hi', 'Yes', M, 'Never call me again'), M).outcome).toBe('refused')
  })
  it('a "no" to the question itself is an answer, not a refusal', () => expect(personResult(talk('Hi', 'Yes', M, 'No, I am not coming'), M).outcome).toBe('answered'))
})
