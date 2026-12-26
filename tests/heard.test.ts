import { describe, expect, it } from 'vitest'
import { heardBack, onlyHeardBack, openingLine, spokenName, verify, type Line, type Question } from '../shared/core.ts'
import { voiced } from '../shared/talk.ts'

const Q: Question[] = [{ id: 'fee', label: 'Fee', kind: 'money', hi: 'fee kitni hai', en: 'what the fee is' }, { id: 'slot', label: 'Time', kind: 'time', hi: 'kal kis time', en: 'what time' }]
const talk = (...t: string[]): Line[] => t.map((text, i) => ({ who: i % 2 ? 'shop' : 'rova', text }))

describe('the opening line on a real call', () => {
  it('says it is an AI, checks who answered, and asks nothing else yet', () => {
    const line = openingLine({ what: 'Dentist appointment', questions: Q }, 'hinglish', '', 'Smile Dental | Best Dentist')
    expect(line).toBe('Namaste, main Trunk Call app se ek AI assistant bol raha hoon, ek customer ki taraf se. Kya meri baat Smile Dental se ho rahi hai?')
    expect(openingLine({ what: 'x', questions: Q }, 'en', 'Asha', 'Smile Dental')).toBe('Hello, this is an AI assistant from the Trunk Call app, calling for Asha. Am I speaking with Smile Dental?')
  })
  it('has a Hindi voice version of its own, so it never depends on the AI', () => {
    const line = openingLine({ what: 'x', questions: Q }, 'hinglish', '', 'Dr. Sharma Dental Clinic')
    expect(voiced(line)).toBe('नमस्ते, मैं Trunk Call app से एक AI assistant बोल रहा हूँ, एक customer की तरफ़ से। क्या मेरी बात Dr Sharma Dental Clinic से हो रही है?')
  })
  it('shortens listing names but keeps real hyphens', () => {
    expect(spokenName('Gupta Digital - Laptop Shop (Main Road)')).toBe('Gupta Digital')
    expect(spokenName('Wi-Fi World')).toBe('Wi-Fi World')
  })
})

describe('numbers are sure only when they were said back and agreed to', () => {
  it('the first real call: 500 heard as 1300 is not confirmed', () => {
    const lines = talk('fee कितनी है?', '₹1300.', 'ठीक है, तेरह सौ रुपये। वैसे, कल किस time appointment मिल सकता है?', 'हाँ, चार बजे।', 'अच्छा, तो कल शाम चार बजे का slot available है। बहुत-बहुत शुक्रिया।')
    const found = verify({ outcome: 'answered', answers: [{ id: 'fee', value: 1300, quote: '₹1300' }, { id: 'slot', value: '4 PM', quote: 'चार बजे' }] }, Q, lines)
    expect(found.answer.fee!.by).toBe('shop')
    const real = onlyHeardBack(found, Q, lines)
    expect([real.answer.fee!.by, real.answer.slot!.by]).toEqual(['unsure', 'unsure'])
  })
  it('counts a clear yes, in digits or words', () => {
    expect(heardBack('₹500', talk('fee?', '₹500.', 'पाँच सौ रुपये, सही है?', 'हाँ जी।'))).toBe(true)
    expect(heardBack('पाँच बजे', talk('time?', 'पाँच बजे।', 'कल शाम पाँच बजे, सही है?', 'जी, पाँच बजे।'))).toBe(true)
    expect(heardBack('saadhe paanch hazaar', talk('price?', 'saadhe paanch hazaar', '5500 rupaye, sahi hai?', 'haan'))).toBe(true)
  })
  it('the second real call: "hmm" is a yes, "phir?" is not', () => {
    const lines = talk('fee कितनी है?', 'कंसल्टेशन फ़ी 500 रुपये।', 'पाँच सौ रुपये, सही है?', 'फिर?', 'अच्छा जी, तो कल किस time appointment मिल सकता है?', 'कल अपॉइंटमेंट आप शाम को आ जाइए 6 बजे।', 'शाम छह बजे, सही है?', 'हम्म।')
    expect(heardBack('कंसल्टेशन फ़ी 500 रुपये', lines)).toBe(false)
    expect(heardBack('कल अपॉइंटमेंट आप शाम को आ जाइए 6 बजे', lines)).toBe(true)
  })
  it('does not count a no, a correction, or a yes to something else', () => {
    expect(heardBack('₹1300', talk('fee?', '₹1300', 'तेरह सौ रुपये, सही है?', 'नहीं, पाँच सौ।'))).toBe(false)
    expect(heardBack('₹1300', talk('fee?', '₹1300', 'तेरह सौ रुपये, सही है?', 'हाँ, पाँच सौ।'))).toBe(false)
    expect(heardBack('₹1300', talk('fee?', '₹1300', 'तेरह सौ। कल का time?', 'हाँ।'))).toBe(false)
    expect(heardBack('₹1300', talk('fee?', '₹1300', 'पाँच सौ रुपये, सही है?', 'हाँ।'))).toBe(false)
  })
  it('accepts any plain question about that number, but not one that asks something new', () => {
    expect(heardBack('5800 का', talk('price?', '5800 का है', 'क्या इसका final price पाँच हज़ार आठ सौ रुपये होगा?', 'हाँ जी'))).toBe(true)
    expect(heardBack('₹1300', talk('fee?', '₹1300', 'अच्छा तेरह सौ, और कल किस time?', 'हाँ।'))).toBe(false)
  })
  it('the corrected number is confirmed once they agree', () => {
    expect(heardBack('पाँच सौ', talk('fee?', '₹1300', 'तेरह सौ रुपये, सही है?', 'नहीं, पाँच सौ।', 'पाँच सौ रुपये, सही है?', 'हाँ।'))).toBe(true)
  })
  it('leaves answers without a number alone', () => expect(heardBack('kal shaam', talk('time?', 'kal shaam'))).toBe(true))
})
