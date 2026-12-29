import { describe, expect, it } from 'vitest'
import { openingLine, type Question } from '../shared/core.ts'
import { personalOpening, script } from '../shared/flow.ts'
import { personResult } from '../shared/person.ts'
import { INTENTS, voiced } from '../shared/talk.ts'
import { callVoice, hers, his, voiceOf, VOICES } from '../shared/voices.ts'

const questions: Question[] = [{ id: 'p', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'the price' }]
const MALE = /(?<![\p{L}\p{M}])(raha (hoon|tha)|sakta (hoon|ji)|\S*unga|gaya ji|रहा (हूँ|था)|सकता (हूँ|जी)|\S*ँगा|गया जी|\S+ता हूँ)(?![\p{L}\p{M}])/u
describe('voices', () => {
  it('leaves no masculine first person in any of our own lines for a woman', () => {
    const lines = [...INTENTS.flatMap((i) => i.hi.flat()), openingLine({ what: 'SSD', questions }, 'hinglish', 'TJ', 'Sharma Store'), personalOpening('TJ', 'hinglish')]
    for (const l of lines) expect(hers(l)).not.toMatch(MALE)
  })
  it('turns our lines back exactly, so the talk engine still knows them', () => {
    for (const l of INTENTS.flatMap((i) => i.hi.flat())) expect(his(hers(l))).toBe(l)
  })
  it('does not touch what is said about other things', () => {
    for (const s of ['Kya aaj ho sakta hai?', 'Kya kal ho sakta ji?', 'Kya aap bata sakte hain?', 'Final price kitna hoga?', 'क्या आज हो सकता है?']) expect(hers(s)).toBe(s)
  })
  it('puts the same words in the approval as on the line', () => {
    const d = { kind: 'shop' as const, phone: '+919800000001', name: 'TJ', lang: 'hinglish' as const, shop: 'Sharma Store', what: 'SSD', questions }
    expect(script(d)[0]).toContain('bol raha hoon')
    expect(script({ ...d, her: true })[0]).toContain('bol rahi hoon')
    expect(hers(voiced(his(script({ ...d, her: true })[0]!))!)).toContain('बोल रही हूँ')
  })
  it('never changes the words of a personal message', () => {
    const message = 'TJ ka message hai: "main aa raha hoon"'
    expect(script({ kind: 'person', phone: '+919800000001', contact: 'c', name: 'TJ', lang: 'hinglish', message, her: true })[1]).toBe(message)
  })
  it('counts a message as delivered only when their own words were said', () => {
    const message = 'TJ ka message hai: "main aaj der se aaunga"'
    const heard = (text: string) => personResult([{ who: 'shop', text: 'haan boliye' }, { who: 'rova', text }, { who: 'shop', text: 'theek hai' }], message).delivered
    expect(heard('TJ का message है: "main aaj der se aaunga"')).toBe(true)
    expect(heard('TJ का message है: "main kal aaunga"')).toBe(false)
  })
  it('falls back to a voice the agent really has', () => {
    expect(callVoice('aparna', ['kabir', 'aparna']).id).toBe('aparna')
    expect(callVoice('aparna', ['kabir']).id).toBe('kabir')
    expect(callVoice('aparna', ['kabir', 'simran']).id).toBe('simran')
    expect(voiceOf('nobody').id).toBe('simran')
    expect(new Set(VOICES.map((v) => v.id)).size).toBe(VOICES.length)
  })
})
