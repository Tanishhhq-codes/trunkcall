/** The recorded sample calls at the top of the home page. Shops, prices and answers are all made up. */
import type { Kind, Question } from '../shared/core.ts'

/** A phrase: what the caption shows, and how Bulbul is told to say it. Each is recorded on its own, so its start and end are exact. */
export type Part = [caption: string, spoken: string]
export interface Turn { who: 'rova' | 'shop'; parts: Part[] }
/** `quote` must end a shop's phrase: that is the moment the answer is stamped. */
export interface Answer { id: string; value: string; quote: string }
export interface Scenario { id: string; label: string; what: string; place: string; shop: string; voice: string; questions: Question[]; turns: Turn[]; answers: Answer[] }

const q = (id: string, label: string, kind: Kind, hi: string, en: string): Question => ({ id, label, kind, hi, en })
const rova = (...parts: Part[]): Turn => ({ who: 'rova', parts })
const shop = (...parts: Part[]): Turn => ({ who: 'shop', parts })
const hello = (about: string, spokenAbout: string, ask: Part): Turn => rova(
  ['Namaste, main Trunk Call app se ek AI assistant bol raha hoon, ek customer ki taraf se.', 'नमस्ते, मैं Trunk Call app से एक AI assistant बोल रहा हूँ, एक customer की तरफ़ से।'],
  [`${about} ke baare mein poochna tha.`, `${spokenAbout} के बारे में पूछना था।`],
  ask,
)
const bye = rova(['Dhanyavaad, main unhe bata dunga. Abhi kuch book nahi hua hai.', 'धन्यवाद, मैं उन्हें बता दूँगा। अभी कुछ book नहीं हुआ है।'])

export const SCENARIOS: Scenario[] = [
  {
    id: 'ssd', label: 'SSD', what: '1TB SSD', place: 'Meerut', shop: 'Sample Computers', voice: 'amit_hi_conversational',
    questions: [q('stock', 'In stock', 'yesno', '1TB SSD stock mein hai kya', 'whether a 1TB SSD is in stock'), q('price', 'Price', 'money', 'final price kitna hoga', 'what the final price is'), q('warranty', 'Warranty', 'time', 'warranty kitni milegi', 'how long the warranty is')],
    turns: [
      hello('1TB SSD', '1TB SSD', ['Stock mein hai kya?', 'Stock में है क्या?']),
      shop(['Haan ji, stock mein hai.', 'हाँ जी, stock में है।']),
      rova(['Achha ji. Final price kitna hoga?', 'अच्छा जी। Final price कितना होगा?']),
      shop(['Paanch hazaar aath sau final.', 'पाँच हज़ार आठ सौ final।'], ['GST mila ke.', 'GST मिला के।']),
      rova(['Theek hai. Aur warranty kitni milegi?', 'ठीक है। और warranty कितनी मिलेगी?']),
      shop(['Paanch saal ki warranty hai.', 'पाँच साल की warranty है।']),
      bye,
    ],
    answers: [{ id: 'stock', value: 'Yes', quote: 'stock mein hai' }, { id: 'price', value: '₹5,800', quote: 'Paanch hazaar aath sau final' }, { id: 'warranty', value: '5 years', quote: 'Paanch saal ki warranty hai' }],
  },
  {
    id: 'bike', label: 'Bike service', what: 'Bike servicing', place: 'Meerut', shop: 'Sample Motors', voice: 'tarun_hi_conversational',
    questions: [q('price', 'Price', 'money', 'servicing ka total kitna lagega', 'what the servicing costs in total'), q('time', 'Time', 'time', 'kitna time lagega', 'how long it takes'), q('pickup', 'Pickup', 'yesno', 'pickup service hai kya', 'whether you pick the bike up')],
    turns: [
      hello('Bike servicing', 'Bike servicing', ['Servicing ka total kitna lagega?', 'Servicing का total कितना लगेगा?']),
      shop(['Haan ji, full servicing barah sau rupaye.', 'हाँ जी, full servicing बारह सौ रुपये।'], ['Oil alag nahi lagega.', 'Oil अलग नहीं लगेगा।']),
      rova(['Theek hai. Isme kitna time lagega, aur pickup service hai kya?', 'ठीक है। इसमें कितना time लगेगा, और pickup service है क्या?']),
      shop(['Teen ghante mein ho jayega.', 'तीन घंटे में हो जाएगा।'], ['Haan, pickup kar lenge.', 'हाँ, pickup कर लेंगे।']),
      bye,
    ],
    answers: [{ id: 'price', value: '₹1,200', quote: 'barah sau rupaye' }, { id: 'time', value: '3 hours', quote: 'Teen ghante mein ho jayega' }, { id: 'pickup', value: 'Yes', quote: 'Haan, pickup kar lenge' }],
  },
  {
    id: 'dentist', label: 'Dentist', what: 'Dentist appointment', place: 'Jaipur', shop: 'Sample Dental Clinic', voice: 'tarun_hi_conversational',
    questions: [q('fee', 'Fee', 'money', 'consultation fee kitni hai', 'what the consultation fee is'), q('slot', 'Time', 'time', 'kal kis time appointment mil sakta hai', 'what time is free tomorrow'), q('walkin', 'Walk-in', 'yesno', 'bina appointment ke aa sakte hain kya', 'whether someone can walk in')],
    turns: [
      hello('Dentist appointment', 'Dentist appointment', ['Consultation fee kitni hai?', 'Consultation fee कितनी है?']),
      shop(['Consultation fee paanch sau rupaye hai.', 'Consultation fee पाँच सौ रुपये है।']),
      rova(['Ji. Kal kis time appointment mil sakta hai?', 'जी। कल किस time appointment मिल सकता है?']),
      shop(['Kal shaam ko paanch baje aa jaiye.', 'कल शाम को पाँच बजे आ जाइए।']),
      rova(['Achha. Bina appointment ke aa sakte hain kya?', 'अच्छा। बिना appointment के आ सकते हैं क्या?']),
      shop(['Nahi, appointment lena padega.', 'नहीं, appointment लेना पड़ेगा।']),
      bye,
    ],
    answers: [{ id: 'fee', value: '₹500', quote: 'paanch sau rupaye hai' }, { id: 'slot', value: 'Tomorrow, 5 pm', quote: 'Kal shaam ko paanch baje' }, { id: 'walkin', value: 'No', quote: 'Nahi, appointment lena padega' }],
  },
]

/** Every phrase of a call in order, with the turn it belongs to. */
export const phrases = (s: Scenario) => s.turns.flatMap((t, turn) => t.parts.map((p) => ({ turn, who: t.who, caption: p[0], spoken: p[1] })))
/** The shop's phrase that holds an answer's words. */
export const proof = (s: Scenario, a: Answer) => phrases(s).findIndex((p) => p.who === 'shop' && p.caption.toLowerCase().includes(a.quote.toLowerCase()))

/** The practice call's questions, for the Hindi voice. */
export const VOICED_QUESTIONS = new Map(Object.entries({
  '1TB SSD stock mein hai kya': '1TB SSD stock में है क्या', 'final price kitna hoga': 'final price कितना होगा', 'warranty kitni milegi': 'warranty कितनी मिलेगी',
  'servicing ka total kitna lagega': 'servicing का total कितना लगेगा', 'kitna time lagega': 'कितना time लगेगा', 'pickup service hai kya': 'pickup service है क्या',
  'consultation fee kitni hai': 'consultation fee कितनी है', 'kal kis time appointment mil sakta hai': 'कल किस time appointment मिल सकता है', 'bina appointment ke aa sakte hain kya': 'बिना appointment के आ सकते हैं क्या',
}).map(([k, v]) => [k.toLowerCase(), v]))
