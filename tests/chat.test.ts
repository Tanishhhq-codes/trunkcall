import { expect, it, vi } from 'vitest'

let reply: object = {}, sent = ''
vi.mock('../server/sarvam.ts', async (real) => ({ ...(await real<object>()), askJson: async (_s: string, user: string) => ((sent = user), reply) }))
const { chat, fair, tongue } = await import('../server/chat.ts')

it('passes on a natural reply that keeps to the facts', async () => {
  reply = { say: 'City Cycles is rated 4.6, a little better than Sharma. Shall I plan that one?', request: false }
  expect((await chat({ text: 'which is better?', before: [], now: 'Shops found: 1. Sharma, rated 4.2; 2. City Cycles, rated 4.6.' })).say).toContain('City Cycles')
})
it('throws away made-up prices, numbers, links and claims about calling', () => {
  expect(fair('It costs about ₹450.', 'cycle service')).toBe(false)
  expect(fair('They said ₹1,200.', 'Price: 1200')).toBe(true)
  for (const bad of ['I am calling them now.', 'I’ll call the shop right away!', 'Main abhi call kar raha hoon.', 'I have already called Sharma just now.', 'See https://x.com', '', 'a'.repeat(500)]) expect(fair(bad, ''), bad).toBe(false)
  for (const good of ['Say yes and I can ring them for you.', 'I can call shops or pass on a message.', 'Haan, main AI hoon. Kise call karna hai?']) expect(fair(good, ''), good).toBe(true)
})
it('never sends a phone number to the AI, and copes with rubbish', async () => {
  reply = { say: 5 }
  expect(await chat({ text: 'why 98765 43210?', before: [{ me: true, text: '+91 9876543210' }, null, 7], now: '' })).toEqual({ say: '', request: false })
  expect(sent).not.toMatch(/43210/)
  expect(await chat({ text: '', before: 'x', now: null })).toEqual({ say: '', request: false })
})
it('answers in the language just used', () => {
  expect(['which one is the best?', 'bhai tu robot hai kya', 'यह क्या है', 'will the shopkeeper get angry at me lol'].map(tongue)).toEqual(['English', 'Hinglish in Latin letters', 'Hindi in Devanagari', 'English'])
})
