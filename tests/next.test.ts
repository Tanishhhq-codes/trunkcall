import { expect, it } from 'vitest'
import { isThem, nextOf, numberIn } from '../shared/next.ts'

it('hears a second try, however it is typed', () => {
  for (const s of ['try agai', 'Try again', 'call again please', 'redial', 'retry', 'phir se call karo', 'dobara lagao', 'फिर से कॉल करो', 'call him again', 'once more']) expect(nextOf(s), s).toEqual({ do: 'again', who: '' })
  expect(nextOf('try again to call raghav')).toEqual({ do: 'again', who: 'raghav' })
  expect(nextOf('राघव को फिर से कॉल करो')).toEqual({ do: 'again', who: 'राघव' })
})
it('knows the other follow-ups', () => {
  const said = { cancel: ['cancel', 'start again', 'rehne do'], thanks: ['thanks!', 'ok thank you'], help: ['help', 'what can you do?'], repeat: ['what did he say?', 'kya bola'], code: ['resend code', 'I didn’t get the code', 'send a new code', 'code nahi aaya'], number: ['wrong number', 'change the number', 'that was the wrong number'], text: ['change the message', 'send another message'], other: ['try another shop', 'next one', 'koi aur dukaan'] }
  for (const [what, all] of Object.entries(said)) for (const s of all) expect(nextOf(s)?.do, s).toBe(what)
})
it('leaves new requests alone', () => {
  for (const s of ['bike servicing near me', 'Call Mom and tell her I will be late', 'another phone case under 500', 'Raghav', 'ask if they changed the number', 'hello kitty bag price', 'next day courier']) expect(nextOf(s), s).toBeUndefined()
  // It has "again" in it, but names nobody the chat knows.
  expect(nextOf('tell mom I will never do it again')?.who).toContain('mom')
})
it('finds a number inside a sentence', () => {
  expect(numberIn('Raghav 98123 45678')).toEqual({ phone: '+919812345678', rest: 'Raghav' })
  expect(numberIn('call +91-9812345678 now')).toEqual({ phone: '+919812345678', rest: 'call now' })
  expect(numberIn('SSD under 6000')).toEqual({ phone: '', rest: 'SSD under 6000' })
  expect(isThem('him') && isThem('usko') && !isThem('Himesh')).toBe(true)
})
