/** Who trunkcall sounds like. Hindi verbs change with the speaker, so each voice also decides between "bol raha hoon" and "bol rahi hoon". */
export interface Voice { id: string; name: string; her: boolean; tone: string; /** Bulbul v4 Flash speakers. */ hi: string; en: string }
export const VOICES: Voice[] = [
  { id: 'kabir', name: 'Kabir', her: false, tone: 'Everyday conversation', hi: 'kabir_hi_conversational', en: 'dev_en_conversational' },
  { id: 'shubh', name: 'Shubh', her: false, tone: 'Customer support', hi: 'shubh_hi_customer', en: 'shubh_hi_customer' },
  { id: 'ratan', name: 'Ratan', her: false, tone: 'More expressive', hi: 'ratan_hi_customer_expressive', en: 'ratan_hi_customer_expressive' },
  { id: 'aparna', name: 'Aparna', her: true, tone: 'Customer support', hi: 'aparna_hi_customer', en: 'aparna_hi_customer' },
  { id: 'aarti', name: 'Aarti', her: true, tone: 'Customer care', hi: 'aarti_hi_customer', en: 'aarti_hi_customer' },
  { id: 'simran', name: 'Simran', her: true, tone: 'Everyday conversation', hi: 'simran_hi_conversation', en: 'simran_en_conversation' },
]
export const KABIR = 'kabir', SIMRAN = 'simran'
export const voiceOf = (id: unknown): Voice => VOICES.find((v) => v.id === id) ?? VOICES.find((v) => v.id === SIMRAN)!
/** The voice a real call will have: the chosen one if the calling agent has it, else Simran, else the agent's own. */
export const callVoice = (chosen: string, real: string[] = []) => voiceOf([chosen, SIMRAN].find((v) => real.includes(v)) ?? real[0] ?? KABIR)

// [his, hers, only when followed by]. "Kya kal ho sakta hai?" is about the thing asked for, not the speaker, so it stays.
const PAIRS: [string, string, string?][] = [
  ['raha hoon', 'rahi hoon'], ['pooch raha tha', 'pooch rahi thi'], ['rakhta hoon', 'rakhti hoon'], ['bolta hoon', 'bolti hoon'], ['sakta', 'sakti', ' hoon| ji|\\.'], ['paata', 'paati', ' ji'],
  ['paunga', 'paungi'], ['dunga', 'dungi'], ['lunga', 'lungi'], ['bataunga', 'bataungi'], ['samajh gaya ji', 'samajh gayi ji'],
  ['रहा हूँ', 'रही हूँ'], ['पूछ रहा था', 'पूछ रही थी'], ['रखता हूँ', 'रखती हूँ'], ['बोलता हूँ', 'बोलती हूँ'], ['सकता', 'सकती', ' हूँ| जी|।'], ['पाता', 'पाती', ' जी'],
  ['पाऊँगा', 'पाऊँगी'], ['दूँगा', 'दूँगी'], ['लूँगा', 'लूँगी'], ['बताऊँगा', 'बताऊँगी'], ['समझ गया जी', 'समझ गई जी'],
]
const rule = (from: string, to: string, then?: string) => {
  const find = new RegExp(`(?<![\\p{L}\\p{M}]|ho |हो )${from}(?![\\p{L}\\p{M}])${then ? `(?=${then})` : ''}`, 'giu')
  return (s: string) => s.replace(find, (m) => (m[0] !== m[0]!.toLowerCase() ? to[0]!.toUpperCase() + to.slice(1) : to))
}
const HERS = PAIRS.map(([a, b, c]) => rule(a, b, c)), HIS = PAIRS.map(([a, b, c]) => rule(b, a, c))
/** Our own lines are written once, in the masculine. These turn them for a woman's voice and back. Never use them on anyone else's words. */
export const hers = (s: string) => HERS.reduce((t, f) => f(t), s)
export const his = (s: string) => HIS.reduce((t, f) => f(t), s)
export const spokenBy = (v: Voice, s: string) => (v.her ? hers(s) : s)
