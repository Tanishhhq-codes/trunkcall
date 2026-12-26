/** Worked examples for reading a call. Without them Sarvam 105B often returns an empty form. Kept unlike the test cases on purpose. */
const Q = 'a1 (money) Price: what the servicing costs\nb2 (time) Time: how long it takes\nc3 (yesno) Pickup: whether you pick the bike up'
const HEAD = `Today is Monday 2026-03-02.\nAbout: bike servicing\nQuestions:\n${Q}\n\nCALLER: Namaste, main Trunk Call app se ek AI assistant bol raha hoon, Asha ki taraf se. Servicing ka total kitna lagega?\n`
const none = { promise: '', promiseQuote: '', promiseDue: '', asked: '' }
export const EXAMPLES: [string, object][] = [
  [`${HEAD}SHOP: Dhai hazaar lagenge, pickup kar lenge.`,
    { answers: [{ id: 'a1', value: '2500', quote: 'Dhai hazaar lagenge' }, { id: 'c3', value: 'yes', quote: 'pickup kar lenge' }], outcome: 'answered', ...none, lang: 'hinglish', say: 'Achha ji, badhiya. Aur kitna time lag jayega?', sayVoice: 'अच्छा जी, बढ़िया। और कितना time लग जाएगा?' }],
  [`${HEAD}SHOP: Aap kaun bol rahe ho? Machine hai kya?`,
    { answers: [], outcome: 'answered', ...none, lang: 'hinglish', say: 'Haan ji, main ek AI assistant hoon, Asha ke liye pooch raha hoon. Servicing kitne mein ho jayegi?', sayVoice: 'हाँ जी, मैं एक AI assistant हूँ, Asha के लिए पूछ रहा हूँ। Servicing कितने में हो जाएगी?' }],
  [`${HEAD}SHOP: Pickup to ho jayega, par aap bol kaun rahe ho?`,
    { answers: [{ id: 'c3', value: 'yes', quote: 'Pickup to ho jayega' }], outcome: 'answered', ...none, lang: 'hinglish', say: 'Ji, main Trunk Call app se ek AI assistant bol raha hoon, Asha ki taraf se. Servicing ka kitna lagega?', sayVoice: 'मैं trunkcall हूँ जी, एक AI assistant, Asha की तरफ़ से। Servicing का कितना लगेगा?' }],
  [`${HEAD}SHOP: Kitni gaadiyan hain?`,
    { answers: [], outcome: 'answered', ...none, asked: 'Kitni gaadiyan hain?', lang: 'hinglish', say: 'Ye main Asha se confirm kar leta hoon ji. Servicing ka kitna lagega?', sayVoice: 'ये मैं Asha से confirm कर लेता हूँ जी। Servicing का कितना लगेगा?' }],
  [`${HEAD}SHOP: Kaunsi gaadi hai?`,
    { answers: [], outcome: 'answered', ...none, asked: 'Kaunsi gaadi hai?', lang: 'hinglish', say: 'Ji, model main Asha se pooch kar bataunga. Waise normal servicing ka kitna lagta hai?', sayVoice: 'जी, model मैं Asha से पूछ कर बताऊँगा। वैसे normal servicing का कितना लगता है?' }],
  [`${HEAD}SHOP: Do ghante lagenge. Engine oil kaunsa dalwana hai?`,
    { answers: [{ id: 'b2', value: '2 hours', quote: 'Do ghante lagenge' }], outcome: 'answered', ...none, asked: 'Engine oil kaunsa dalwana hai?', lang: 'hinglish', say: 'Ye main Asha se pooch kar bataunga ji. Servicing ka kitna lagega?', sayVoice: 'ये मैं Asha से पूछ कर बताऊँगा जी। Servicing का कितना लगेगा?' }],
  [`${HEAD}SHOP: Abhi mechanic nahi hai, shaam ko phone karna. Rate list bhi tab bhej dunga.`,
    { answers: [], outcome: 'call_later', promise: 'Send the rate list', promiseQuote: 'Rate list bhi tab bhej dunga', promiseDue: '2026-03-02', asked: '', lang: 'hinglish', say: 'Theek hai ji, shaam ko baat karte hain.', sayVoice: 'ठीक है जी, शाम को बात करते हैं।' }],
  [`${HEAD}SHOP: It is 1800 all included, ready by evening, but no pickup.`,
    { answers: [{ id: 'a1', value: '1800', quote: 'It is 1800 all included' }, { id: 'b2', value: 'same day, by evening', quote: 'ready by evening' }, { id: 'c3', value: 'no', quote: 'no pickup' }], outcome: 'answered', ...none, lang: 'en', say: 'Great, thank you so much.', sayVoice: '' }],
]
