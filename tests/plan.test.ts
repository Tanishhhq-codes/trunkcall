import { describe, expect, it } from 'vitest'
import { hasPlan } from '../server/read.ts'
import { cleanMessage } from '../shared/core.ts'

describe('a message to pass on', () => {
  it.each(['call mummy', 'mummy ko call karo', 'Phone Rahul'])('never reads the command out: %s', (said) => expect(cleanMessage({ to: 'x', text: said, kind: 'tell' }, said)?.text).toBe(''))
  it('keeps real words, also ones about calling', () => {
    expect(cleanMessage({ to: 'Rahul', text: 'party cancel hai', kind: 'tell' }, 'Rahul ko bolo party cancel hai')?.text).toBe('party cancel hai')
    expect(cleanMessage({ to: 'Rahul', text: 'Call me back when you are free, it is about the flat.', kind: 'tell' }, 'x')?.text).toContain('Call me back')
  })
  it.each([['When is the plumber coming?', 'text'], ['Train kitne baje pahunchegi?', 'text'], ['Are you coming tomorrow?', 'yesno'], ['Kal aa rahe ho kya?', 'yesno']])('%s is answered by %s', (text, answer) => expect(cleanMessage({ to: 'x', text, kind: 'ask', answer: 'yesno' }, 'ask x')?.answer).toBe(answer))
  it('is nothing without a person', () => expect(cleanMessage({ to: '', text: 'hi' }, 'hi')).toBeNull())
})

describe('a plan worth keeping', () => {
  it.each([[{}, false], [{ needsCall: false, job: { what: 'milk' }, message: null, tasks: [] }, false], [{ needsCall: true, job: { what: 'milk' } }, true], [{ needsCall: false, message: { to: 'papa', text: '' } }, true], [{ needsCall: false, tasks: [{ title: 'Pay Rahul' }] }, true]])('%o: %s', (r, yes) => expect(hasPlan(r)).toBe(yes))
})
