import { describe, expect, it } from 'vitest'
import { checkLine, nextLine, openingLine, verify, type Fact, type Line } from '../shared/core.ts'
import { INTENTS, talk, voiced } from '../shared/talk.ts'
import { SCENARIOS, VOICED_QUESTIONS } from '../src/hear.ts'

const ssd = SCENARIOS[0]!
const job = { what: ssd.what, questions: ssd.questions, name: '', answer: {} as Record<string, Fact>, lang: 'hinglish' as const }
const opening: Line = { who: 'rova', text: openingLine(job, 'hinglish', '') }
const reply = (text: string, more: Partial<typeof job> = {}, before: Line[] = [opening]) => talk({ ...job, ...more }, [...before, { who: 'shop', text }])

describe('talk that holds no answer is handled without the AI', () => {
  it.each([
    ['Kaun bol raha hai?', 'who'], ['Aap kaun?', 'who'], ['Kahan se bol rahe ho?', 'who'], ['Who is this?', 'who'], ['कौन बोल रहा है?', 'who'], ['Haan ji, kaun?', 'who'],
    ['Tum robot ho kya?', 'robot'], ['Ye recording hai ya insaan?', 'robot'], ['Are you a real person?', 'robot'], ['Kya aap AI ho?', 'robot'], ['रोबोट हो क्या?', 'robot'],
    ['Hello?', 'hello'], ['Hello hello', 'hello'], ['Namaste ji', 'hello'], ['Haan boliye', 'ready'], ['Ji bataiye', 'ready'],
    ['Phir se boliye', 'again'], ['Awaaz nahi aa rahi', 'again'], ['Samajh nahi aaya', 'again'], ['Kya?', 'again'], ['Sorry?', 'again'],
    ['Ek minute rukiye', 'hold'], ['Ruko, dekh kar batata hoon', 'hold'], ['Hold on', 'hold'],
    ['Kya kaam hai?', 'why'], ['Kya chahiye aapko?', 'why'], ['Kis liye phone kiya?', 'why'],
    ['Mera number kahan se mila?', 'source'], ['How did you get my number?', 'source'],
    ['Order kar doon?', 'buy'], ['Advance bhejo pehle', 'buy'], ['Dukaan pe aa jao', 'visit'], ['Aake dekh lo', 'visit'],
    ['Customer se baat karao', 'direct'], ['Unka number do', 'direct'], ['WhatsApp pe photo bhej doon?', 'whatsapp'],
    ['Call record ho rahi hai kya?', 'record'], ['Pata nahi', 'unknown'], ['Hindi mein bolo', 'hindi'], ['Can we speak in English?', 'english'],
    ['Phone mat karna dobara', 'stop'], ['Time waste mat karo', 'stop'], ['Do not call me again', 'stop'],
    ['Galat number hai', 'wrong'], ['Abhi busy hoon', 'later'], ['Baad mein call karo', 'later'], ['Ek ghante baad call karo', 'later'], ['Shaam ko phone karna', 'later'],
  ])('%s', (text, intent) => expect(reply(text)?.intent).toBe(intent))

  it.each(['5800 lagega', 'Haan, stock mein hai', 'Stock mein hai bhai, lekin tum ho kaun?', 'Paanch saal ki warranty', 'Kitne piece chahiye?', 'Kaunsi company ka chahiye?', 'Samsung chalega?', 'Kal tak mil jayega', 'Ek minute, 5800 ka hai', 'Price kaun si wali ka?', 'Nahi hai abhi', 'Aaj hi le jao, 5500 final', 'Book kar do 5500 mein', 'Budget kitna hai?', 'Kaun sa wala, 1TB ya 2TB?'])('leaves "%s" to the AI', (text) => expect(reply(text)).toBeNull())
})

describe('a plain yes or no', () => {
  it('answers the one yes/no question just asked, in the shop\'s words', () => {
    expect(reply('Haan ji')?.answer.stock).toEqual({ value: 'Yes', quote: 'Haan ji', by: 'shop' })
    expect(reply('Haan ji')?.line).toMatch(/final price kitna hoga\?$/)
    const no = reply('Nahi hai')!
    expect([no.answer.stock?.value, no.more]).toEqual(['No', false])
  })
  it('counts only when it is nothing else, and is not a question back', () => {
    for (const t of ['Haan?', 'Ji?', 'Nahi?', 'Yes?', 'हाँ?', 'Haan ji, shayad', 'Haan, agar mil gaya to', 'Haan. Kal pakka bataunga', 'Yes, I think so', 'Nahi nahi, hai to']) expect(reply(t)?.answer.stock, t).toBeUndefined()
    for (const [t, value] of [['Haan', 'Yes'], ['Haan ji.', 'Yes'], ['Yes sir', 'Yes'], ['Bilkul', 'Yes'], ['हाँ जी।', 'Yes'], ['Nahi', 'No'], ['No', 'No'], ['नहीं।', 'No']]) expect(reply(t!)?.answer.stock, t).toMatchObject({ value, by: 'shop' })
  })
  it('is never guessed when two things, or something else, were asked', () => {
    const two: Line = { who: 'rova', text: 'Aur 1TB SSD stock mein hai kya aur final price kitna hoga?' }
    expect(reply('Haan ji', {}, [two])).toBeNull()
    expect(reply('Haan ji', { answer: { stock: { value: 'Yes', quote: 'hai', by: 'shop' } } }, [{ who: 'rova', text: 'Aur final price kitna hoga?' }])).toBeNull()
  })
})

describe('what it says', () => {
  const every = ['Kaun bol raha hai?', 'Tum robot ho kya?', 'Hello?', 'Phir se boliye', 'Kya kaam hai?', 'Order kar doon?', 'Dukaan pe aa jao', 'Customer se baat karao', 'WhatsApp pe photo bhej doon?', 'Mera number kahan se mila?', 'Call record ho rahi hai kya?']
  it('always comes back to the open question', () => { for (const t of every) expect(reply(t)?.line, t).toMatch(/stock mein hai kya\?$/) })
  it('never claims to be a person, and never agrees to buy or come', () => {
    expect(reply('Tum robot ho kya?')?.line).toMatch(/AI/)
    expect(reply('Tum insaan ho?')?.line).toMatch(/insaan nahi/)
    for (const i of INTENTS) for (const [t] of i.hi) expect(t).not.toMatch(/main insaan hoon|order kar dijiye|aa jaunga|book kar d/i)
  })
  it('does not say the same thing twice in a row', () => {
    const lines: Line[] = [opening]
    const heard: string[] = []
    for (let i = 0; i < 2; i++) {
      const r = talk(job, [...lines, { who: 'shop', text: 'Kaun ho aap?' }])!
      heard.push(r.line)
      lines.push({ who: 'shop', text: 'Kaun ho aap?' }, { who: 'rova', text: r.line })
    }
    expect(heard[0]).not.toBe(heard[1])
  })
  it('waits without asking when told to hold on, and hangs up when told to stop', () => {
    expect(reply('Ek minute rukiye')).toMatchObject({ more: true, line: expect.not.stringContaining('?') })
    expect(reply('Phone mat karna dobara')).toMatchObject({ more: false, line: expect.not.stringContaining('?') })
    expect(reply('Phone mat karna, kaun ho tum?')?.intent).toBe('stop')
  })
  it('moves on when the shop does not know', () => {
    expect(reply('Pata nahi')?.line).toMatch(/final price kitna hoga\?$/)
    const last = { stock: { value: 'Yes', quote: 'hai', by: 'shop' as const }, price: { value: 5800, quote: '5800', by: 'shop' as const } }
    expect(reply('Pata nahi', { answer: last }, [{ who: 'rova', text: 'Aur warranty kitni milegi?' }])).toMatchObject({ more: false })
  })
  it('never goes back to what the shop said it does not know, and gives up politely in the end', () => {
    const lines: Line[] = [opening]
    const talkTo = (text: string) => { const r = talk(job, [...lines, { who: 'shop', text }])!; lines.push({ who: 'shop', text }, { who: 'rova', text: r.line }); return r }
    talkTo('Pata nahi')
    expect(talkTo('Kaun ho?').line).not.toMatch(/stock mein hai/)
    let turns = 0
    for (; turns < 12; turns++) if (!talkTo('Hello?').more) break
    expect(turns).toBeLessThan(8)
    expect(lines.at(-1)!.text).toMatch(/kuch book nahi/)
  })
  it('stays in Hindi for Hindi written in English letters', () => {
    for (const t of ['Ek minute rukiye', 'Order kar doon?', 'Dukaan aa jao seedhe', 'Advance bhejo pehle bhai']) expect(reply(t)?.lang, t).toBe('hinglish')
    expect(reply('Hold on, let me check')?.lang).toBe('en')
  })
  it('answers two questions in one breath', () => expect(reply('Kaun ho? Robot ho kya?')?.line).toMatch(/AI assistant hoon, insaan nahi\..*Trunk Call/))
  it('follows the shop into English', () => expect(reply('Who is this?')?.line).toMatch(/^This is the AI assistant from the Trunk Call app, calling for a customer\. Could you tell me whether/))
  it('says "I will check" differently the second time', () => {
    const hear = (lines: Line[]) => verify({ outcome: 'answered' }, job.questions, lines, job.what)
    const first = hear([opening, { who: 'shop', text: 'Kitne piece chahiye?' }]).say
    const second = nextLine(job, hear([opening, { who: 'shop', text: 'Kitne piece chahiye?' }, { who: 'rova', text: first }, { who: 'shop', text: 'Kaunsi company?' }]), 1).line
    expect(first).toContain(checkLine('hinglish', job.what))
    expect(second).toMatch(/^Ye bhi customer se hi poochna padega ji\. Aur/)
  })
})

describe('the voice needs no AI for our own lines', () => {
  it('every small-talk line has its Hindi script', () => {
    for (const s of SCENARIOS) {
      const j = { ...job, what: s.what, questions: s.questions }
      const open: Line = { who: 'rova', text: openingLine(j, 'hinglish', 'Asha') }
      expect(voiced(open.text, VOICED_QUESTIONS), open.text).toBeTruthy()
      for (const t of ['Kaun ho?', 'Robot ho?', 'Hello', 'Phir se boliye', 'Kya kaam hai?', 'Ek minute', 'Order kar doon?', 'Dukaan pe aa jao', 'Unka number do', 'WhatsApp karo', 'Pata nahi', 'Phone mat karo', 'Galat number', 'Baad mein call karo', 'Haan boliye', 'Haan ji']) {
        const r = talk(j, [open, { who: 'shop', text: t }])
        if (r) expect(voiced(r.line, VOICED_QUESTIONS), r.line).toMatch(/[\u0900-\u097F]/)
      }
    }
  })
  it('keeps names and items as they are, and gives up on anything it does not know', () => {
    expect(voiced('Main Trunk Call app ka AI assistant hoon ji, Asha ki taraf se.')).toBe('मैं Trunk Call app का AI assistant हूँ जी, Asha की तरफ़ से।')
    expect(voiced('Achha ji, badhiya. Something new entirely.')).toBeNull()
  })
})
