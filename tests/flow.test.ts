import { beforeAll, describe, expect, it } from 'vitest'
import { openingLine } from '../shared/core.ts'
import { MAX_STALLS, PERSONAL_OPENING, personalOpening, script, start, step, type Draft, type FlowEvent } from '../shared/flow.ts'
import { A, at, base, EDITED, explore, FIXED, isOpening, longestTalk, MUM, ONE, PRICE, SAFE, SHOP, TICK, trapped, type Report } from './flow-explorer.ts'

describe('every reachable state: one call slot', () => {
  let r: Report
  beforeAll(() => { r = explore(ONE) }, 120_000)
  it('breaks no rule, and the search ends because nothing is left', () => {
    console.log(`flow, ${ONE.name}: ${r.states} states, ${r.transitions} transitions, longest talk ${longestTalk(r, ONE)} turns`)
    expect(r.broken, r.path.map((m) => (m === TICK ? m : m.type)).join(' > ')).toBeUndefined()
    expect(r.exhausted).toBe(true)
    expect(r.transitions).toBe(r.states * ONE.moves.length)
  })
  it('never traps a live call, and talk alone always reaches the end', () => {
    expect(trapped(r)).toBe(0)
    expect(longestTalk(r, ONE)).toBeLessThan(20)
  })
  it('really visits every phase, effect and fixed line', () => {
    expect([...r.phases].sort()).toEqual(['approved', 'asking', 'awaiting', 'closing', 'dialling', 'draft', 'ended', 'message', 'opening', 'ringing'])
    expect([...r.effects].sort()).toEqual([...SAFE].sort())
    expect([...FIXED].filter((t) => !r.said.has(t))).toEqual([])
  })
  it('says so when a search is cut short', () => expect(explore(ONE, step, { limit: 50 }).exhausted).toBe(false))
})

// ---- The words themselves, and a few calls written out in full ----
describe('the opening', () => {
  const j = { what: 'a fan', questions: [PRICE] }
  it('of a shop call says it is an AI and for whom, in both languages', () => {
    expect(openingLine(j, 'en', 'Asha', 'Gupta Digital')).toBe('Hello, this is an AI assistant from the Trunk Call app, calling for Asha. Am I speaking with Gupta Digital?')
    expect(openingLine(j, 'hinglish', 'Asha', 'Gupta Digital')).toBe('Namaste, main Trunk Call app se ek AI assistant bol raha hoon, Asha ki taraf se. Kya meri baat Gupta Digital se ho rahi hai?')
    for (const lang of ['en', 'hinglish'] as const) expect(isOpening(openingLine(j, lang, 'Asha', 'Gupta Digital'), 'Asha')).toBe(true)
  })
  it('of a personal call does too', () => {
    expect(PERSONAL_OPENING.en).toBe("Hi, I'm an AI assistant calling for <name>. Can I give you a message from them?")
    expect(personalOpening(' Asha ', 'en')).toBe("Hi, I'm an AI assistant calling for Asha. Can I give you a message from them?")
    expect(personalOpening('Asha', 'hinglish')).toBe('Namaste, main ek AI assistant hoon, Asha ki taraf se call kar raha hoon. Kya main unka ek message de sakta hoon?')
    expect(personalOpening('A$&B', 'en')).toContain('for A$&B.')
  })
})

describe('calls written out', () => {
  const play = (draft: Draft, ...types: string[]) => {
    let s = start({ ...base, now: at(600) })
    const heard: string[] = []
    for (const type of ['write', 'propose', 'approve', 'dial', 'connected', ...types]) {
      const r = step(s, (type === 'write' ? { type, call: 'x', draft } : { type, call: 'x' }) as FlowEvent)
      s = r.state
      for (const x of r.effects) heard.push(x.type === 'say' ? x.text : x.type === 'noteFollowUp' ? `note ${x.about}` : x.type)
    }
    return { s, c: s.calls.x!, heard: heard.slice(2) }
  }
  it('a shop: name, questions, goodbye', () => {
    const { c, heard } = play(SHOP, 'yes', 'answer', 'answer', 'silence')
    expect(heard).toEqual([...script(SHOP), 'Thank you, I will pass this on. Nothing is booked yet.', 'hangUp', 'notifyUser'])
    expect(c).toMatchObject({ phase: 'ended', outcome: 'answered', checked: false })
  })
  it('a person who says no is left alone but not blocked, and one who objects is blocked', () => {
    const no = play(MUM, 'no')
    expect([no.c.outcome, no.s.blocked, no.heard.includes('I will be home by nine.')]).toEqual(['declined', [], false])
    expect([play(MUM, 'objects').c.outcome, play(MUM, 'objects').s.blocked]).toEqual(['objected', [A]])
  })
  it('a request to book becomes a note, and so does the user\'s yes', () => {
    const { c, heard } = play(EDITED, 'yes', 'asksToBook', 'answer', 'hungUp', 'bookingYes')
    expect(heard.filter((h) => h.startsWith('note'))).toEqual(['note booking', 'note booking_yes'])
    expect(c.wants).toBe(false)
  })
  it(`says goodbye after ${MAX_STALLS} questions it cannot answer`, () => expect(play(MUM, 'yes', 'asks', 'asks', 'asks').c.phase).toBe('closing'))
})
