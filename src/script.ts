import { type Fact, type Line, type Question, type Status } from '../shared/core.ts'

export const questions: Question[] = [
  { id: 'price', label: 'Price', kind: 'money', hi: 'Servicing ka total kitna lagega', en: 'what the servicing costs in total' },
  { id: 'time', label: 'Time', kind: 'time', hi: 'kitna time lagega', en: 'how long it takes' },
  { id: 'pickup', label: 'Pickup', kind: 'yesno', hi: 'pickup service hai kya', en: 'whether you pick the bike up' },
]
const said = (value: string | number, quote: string): Fact => ({ value, quote, by: 'shop' })
const open: Line = { who: 'rova', text: 'Namaste, main Trunk Call app se ek AI assistant bol raha hoon, ek customer ki taraf se. Bike servicing ke baare mein poochna tha. Servicing ka total kitna lagega?' }

export interface Script { lines: Line[]; status: Status; answer: Record<string, Fact>; promise?: string }
/** Made-up shops and made-up calls. They show the whole flow without phoning anyone or using credit. */
export const SCRIPTS: Record<string, Script> = {
  'Sample Motors': {
    status: 'answered',
    lines: [open, { who: 'shop', text: 'Haan ji, full servicing barah sau rupaye. Oil alag nahi lagega.' }, { who: 'rova', text: 'Theek hai. Isme kitna time lagega, aur pickup service hai kya?' }, { who: 'shop', text: 'Teen ghante mein ho jayega. Haan, pickup kar lenge.' }, { who: 'rova', text: 'Dhanyavaad, main unhe bata dunga. Abhi kuch book nahi hua hai.' }],
    answer: { price: said(1200, 'barah sau rupaye'), time: said('3 hours', 'Teen ghante mein ho jayega'), pickup: said('Yes', 'Haan, pickup kar lenge') },
  },
  'Sample Auto Care': {
    status: 'answered',
    lines: [open, { who: 'shop', text: 'Bhaiya 950 lagega, lekin gaadi kal milegi.' }, { who: 'rova', text: 'Ji. Pickup service hai kya?' }, { who: 'shop', text: 'Nahi, pickup nahi hai. Aana padega. Parts ki list kal bhej dunga.' }, { who: 'rova', text: 'Dhanyavaad, main unhe bata dunga. Abhi kuch book nahi hua hai.' }],
    answer: { price: said(950, '950 lagega'), time: said('Next day', 'gaadi kal milegi'), pickup: said('No', 'pickup nahi hai') },
    promise: 'Send the parts list',
  },
  'Sample Service Point': { status: 'no_answer', lines: [], answer: {} },
}
/** How each sample line is spoken: Hindi in its own script, which Bulbul reads far better. scripts/voices.ts records them. */
export const SPOKEN: Record<string, string> = {
  [open.text]: 'नमस्ते, मैं Trunk Call app से एक AI assistant बोल रहा हूँ, एक customer की तरफ़ से। Bike servicing के बारे में पूछना था। Servicing का total कितना लगेगा?',
  'Haan ji, full servicing barah sau rupaye. Oil alag nahi lagega.': 'हाँ जी, full servicing बारह सौ रुपये। Oil अलग नहीं लगेगा।',
  'Theek hai. Isme kitna time lagega, aur pickup service hai kya?': 'ठीक है। इसमें कितना time लगेगा, और pickup service है क्या?',
  'Teen ghante mein ho jayega. Haan, pickup kar lenge.': 'तीन घंटे में हो जाएगा। हाँ, pickup कर लेंगे।',
  'Dhanyavaad, main unhe bata dunga. Abhi kuch book nahi hua hai.': 'धन्यवाद, मैं उन्हें बता दूँगा। अभी कुछ book नहीं हुआ है।',
  'Bhaiya 950 lagega, lekin gaadi kal milegi.': 'भैया, नौ सौ पचास लगेगा, लेकिन गाड़ी कल मिलेगी।',
  'Ji. Pickup service hai kya?': 'जी। Pickup service है क्या?',
  'Nahi, pickup nahi hai. Aana padega. Parts ki list kal bhej dunga.': 'नहीं, pickup नहीं है। आना पड़ेगा। Parts की list कल भेज दूँगा।',
}
export const recording = (l: Line) => {
  const i = Object.keys(SPOKEN).indexOf(l.text)
  return i < 0 ? undefined : `/voice/sample-${i}.mp3`
}
