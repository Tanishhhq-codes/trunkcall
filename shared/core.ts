/** trunkcall's rules. The model reads the conversation; this code decides what is believed and what happens next. */
import type { Contact, Message } from './person.ts'
import { money, namesMoney, otherMoney } from './money.ts'
import { rank } from './rank.ts'
export { callingHours, TRY_UNTIL } from './rules.ts'
export type Kind = 'money' | 'time' | 'yesno' | 'text'
export type Lang = 'hinglish' | 'en'
/** One thing to find out. `hi` and `en` are how trunkcall says it out loud. */
export interface Question { id: string; label: string; kind: Kind; hi: string; en: string }
export interface Line { who: 'rova' | 'shop'; text: string; /** What was really said, when the call was in another language and `text` is its English translation. */ own?: string }
/** "unsure" means the model heard it, but the shop's words do not prove it. */
export interface Fact { value: string | number; quote: string; by: 'shop' | 'you' | 'unsure'; /** How likely Sarvam Prism finds it that they stated this firmly, 0 to 1. */ p?: number }
export type Status = 'new' | 'queued' | 'calling' | 'answered' | 'no_answer' | 'call_later' | 'wrong_number' | 'refused' | 'failed'
export interface Shop {
  id: string; name: string; phone: string; picked: boolean; status: Status; lines: Line[]; answer: Record<string, Fact>
  km?: number; rating?: number; ratings?: number; address?: string; map?: string
  at?: string; seconds?: number; mode?: 'live' | 'practice' | 'you' | 'sample'; callId?: string; /** Your yes to this one call, as saved by the server. */ approval?: string; note?: string
}
export interface Job { id: string; what: string; search: string; place: string; budget: number | null; count: number; questions: Question[]; shops: Shop[]; createdAt: string; source?: 'google' | 'tomtom' | 'osm'; chosen?: string; sample?: boolean; /** Three letters, such as USD. Older requests have none and are in rupees. */ currency?: string }
export interface Task { id: string; title: string; who: string; due: string | null; done: boolean; from?: string; shop?: string
  /** A call the shop asked for later. `at` is India time, such as 2026-12-24T17:00:00+05:30, when they named one. */
  again?: boolean; at?: string }
export interface Memory { id: string; text: string; at: string }
export interface Settings { mode: 'dark' | 'light'; name: string; /** Your own mobile number, once given. */ mine: string; lang: Lang; /** A code from tongues.ts, or empty for Hindi and English. Practice calls only. */ tongue: string; voice: 'device' | 'sarvam' | 'off'; /** Who trunkcall sounds like: an id in voices.ts. */ speaker: string; place: string; currency: string; keepTranscripts: boolean; notify: boolean; code: string }
export interface Data { jobs: Job[]; tasks: Task[]; memories: Memory[]; log: { at: string; text: string }[]; contacts: Contact[]; messages: Message[]; settings: Settings }
export interface Plan {
  job: { what: string; place: string; budget: number | null; count: number; questions: Omit<Question, 'id'>[]; business: { name: string; phone: string } | null } | null
  tasks: { title: string; who: string; due: string | null }[]
}
export interface Found { answer: Record<string, Fact>; outcome: 'answered' | 'call_later' | 'wrong_number'; promise: { text: string; due: string | null } | null; say: string; lang: Lang
  /** What the shop just asked that only the customer can answer. */
  asked?: string
  /** It already said "I will check" on this call, so it says it another way now. */
  again?: boolean }

const clip = (v: unknown, n: number) => {
  const s = typeof v === 'string' ? v.trim().slice(0, n) : ''
  return /^(null|none|n\/a|unknown)$/i.test(s) ? '' : s
}
export const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const KINDS: Kind[] = ['money', 'time', 'yesno', 'text']

export const PRICE: Omit<Question, 'id'> = { label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price would be' }
export const BASICS: Omit<Question, 'id'>[] = [
  PRICE,
  { label: 'Available', kind: 'yesno', hi: 'abhi available hai kya', en: 'whether it is available now' },
  { label: 'Time', kind: 'time', hi: 'kitna time lagega', en: 'how long it takes' },
]

const words = (s: string) => new Set(s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 || /\d/.test(w)))
const overlap = (a: string, b: string) => {
  const [x, y] = [words(a), words(b)]
  return x.size ? [...x].filter((w) => y.has(w)).length / x.size : 0
}

// "When is the plumber coming?" cannot be answered yes or no, whatever the model says.
const OPEN_ASK = / (when|what|where|who|whom|which|why|how|kab|kahan|kaha|kaun|kon|kyun|kyu|kaise|kitn\p{L}*|kis|kiska|kya (time|rate|price|plan)|कब|कहाँ|कहां|कौन|क्यों|कैसे|कितन[\p{L}\p{M}]*|किस) /u
const ORDER_TO_CALL = /^(please |pls )?(call|phone|ring|dial)( up)?( to)? .{1,40}$|^.{1,40} (ko )?(call|phone|fon|कॉल) (kar|karo|kar do|kardo|lagao|laga do|karna)$/i
/** A message to pass on. The text is empty when the user has not said what to say, so that they are asked instead of the command being read out. */
export function cleanMessage(raw: any, said: string): { to: string; text: string; kind: 'tell' | 'ask'; answer: 'yesno' | 'text' } | null {
  const to = clip(raw?.to, 40)
  if (!to) return null
  let text = clip(raw?.text, 240)
  if (norm(text) === norm(said) || norm(text) === norm(to) || ORDER_TO_CALL.test(norm(text))) text = ''
  const kind = raw?.kind === 'ask' ? 'ask' as const : 'tell' as const
  return { to, text, kind, answer: kind === 'ask' && raw?.answer === 'yesno' && !OPEN_ASK.test(` ${norm(text)} `) ? 'yesno' : 'text' }
}

export function cleanPlan(raw: any): Plan {
  const what = clip(raw?.job?.what, 100)
  const seen = new Set<string>()
  const questions = (Array.isArray(raw?.job?.questions) ? raw.job.questions : []).flatMap((q: any) => {
    const kind = KINDS.find((k) => k === q?.kind) ?? 'text'
    // The model sometimes names a question by its type ("Yesno"); give it a real heading.
    const named = clip(q?.label, 24)
    const label = /^(yes ?\/? ?no|yesno|text|money|time|question)$/i.test(named) ? ({ money: 'Price', time: 'Time', yesno: 'Check', text: 'Detail' } as const)[kind] : named
    if (!label || seen.has(label.toLowerCase())) return []
    seen.add(label.toLowerCase())
    return [{ label, kind, hi: clip(q.hi, 90) || label, en: clip(q.en, 90) || label }]
  }).slice(0, 5)
  const name = clip(raw?.job?.business?.name, 60)
  return {
    job: what ? {
      what, place: clip(raw.job.place, 80),
      budget: typeof raw.job.budget === 'number' && raw.job.budget > 0 ? Math.round(raw.job.budget) : null,
      count: Math.min(5, Math.max(1, Math.round(Number(raw.job.count)) || 3)),
      questions: questions.length ? questions : BASICS,
      business: name ? { name, phone: clip(raw.job.business.phone, 20) } : null,
    } : null,
    tasks: (Array.isArray(raw?.tasks) ? raw.tasks : []).slice(0, 8).flatMap((t: any) => {
      const title = clip(t?.title, 140)
      // A reminder to do the very thing trunkcall is about to call about is a duplicate.
      return title && !(what && overlap(what, title) >= 0.6) ? [{ title, who: clip(t?.who, 60) || 'me', due: isDate(t?.due) ? t.due : null }] : []
    }),
  }
}


// A warranty answer has to talk about warranty or a length of time.
const WARRANTY = /(warrant|guarant|saal|sal\b|year|month|mahin|वारंटी|गारंटी|साल|महीन)/i
// "I will tell you later" is a promise, not an answer.
const LATER = /(bata d(e|u)nga|bata denge|batata h(oo|u)n|bataunga|bataenge|confirm kar(ke|ta|enge|unga)|check kar(ke|ta|enge|unga)|pata kar(ke|ta|enge|unga)|baad mein|will (tell|confirm|check|let you know)|get back|call (you )?back|बता दूंगा|बताऊंगा|बाद में)/i
// "10,000 ke aaspaas" is a guess at the price, not the price.
const ABOUT = / (aas ?paas|as ?pas|lag ?bhag|lagbag|kareeb|karib|takriban|andazan|around|about|approx|approximately|roughly|आस ?पास|लगभग|करीब|क़रीब|तकरीबन|अंदाज़न|अंदाजन) /u
// "5500 se start" and "5500 tak" are where a price begins or ends, not what it will be.
const BOUND = / (se (start|shuru|upar|lekar)|starting|starts (at|from)|start hai|minimum|at least|kam se kam|up ?to|onwards?|upwards?|से (शुरू|शुरु|ऊपर|लेकर)|कम से कम|(\d+|sau|hazaar|hazar|hajar|lakh|सौ|हज़ार|हजार|लाख)( (rupaye|rupay|rupees|rs|रुपये|रुपए))? (tak|तक)) /u
// Tax still to be added. "GST alag nahi hai" and "no extra GST" mean it is already in.
const TAX = / ((gst|tax|जीएसटी|टैक्स) (\S+ )?(alag|extra|separate|separately|अलग|एक्स्ट्रा)(?! (se )?(nahi|nahin|नहीं))|(?<!(no|not|without|nahi) )(plus|extra|without|excluding|bina|बिना|प्लस) (gst|tax|जीएसटी|टैक्स)|(gst|tax|जीएसटी|टैक्स) (ke bina|के बिना)) /u
// Not "na": "hai na" means "isn't it" and is a yes.
const NO = / (nahi|nahin|nai|no|not|none|nope|never|band|khatam|khatm|out of stock|unavailable|नहीं|नही|बंद|ख़त्म|खत्म) /
const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\+/g, ' plus ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()

// Shopkeepers say prices in words as often as in digits.
const WORDS: Record<number, string> = {
  1: 'ek one एक', 2: 'do two दो', 3: 'teen three तीन', 4: 'char chaar four चार', 5: 'paanch panch five पांच पाँच', 6: 'chhe chhah che six छह छः छे', 7: 'saat seven सात', 8: 'aath eight आठ', 9: 'nau nine नौ', 10: 'das ten दस',
  11: 'gyarah eleven ग्यारह', 12: 'barah baarah twelve बारह', 13: 'terah thirteen तेरह', 14: 'chaudah fourteen चौदह', 15: 'pandrah fifteen पंद्रह पन्द्रह', 16: 'solah sixteen सोलह', 17: 'satrah seventeen सत्रह', 18: 'atharah eighteen अठारह', 19: 'unnees nineteen उन्नीस',
  20: 'bees twenty बीस', 25: 'pachees pachis पच्चीस', 30: 'tees thirty तीस', 35: 'paintees पैंतीस', 40: 'chalis chaalis forty चालीस', 45: 'paintalis पैंतालीस', 50: 'pachas pachaas fifty पचास', 55: 'pachpan पचपन', 60: 'saath sixty साठ', 65: 'painsath पैंसठ',
  70: 'sattar seventy सत्तर', 75: 'pachhattar पचहत्तर', 80: 'assi eighty अस्सी', 85: 'pachasi पचासी', 90: 'nabbe ninety नब्बे', 95: 'pachanve पंचानवे',
  // Hindi has its own word for every number up to 99, and "chhappan sau" is an everyday price.
  21: 'ikkees ikkis इक्कीस', 22: 'bais baees baais बाईस बाइस', 23: 'teis teyis तेईस तेइस', 24: 'chaubees chaubis चौबीस', 26: 'chhabbees chhabbis chabbis छब्बीस', 27: 'sattais satais सत्ताईस सत्ताइस', 28: 'atthais athais अट्ठाईस अठ्ठाईस अट्ठाइस', 29: 'untis untees उनतीस उन्तीस',
  31: 'ikattis iktis इकतीस इकत्तीस', 32: 'battis battees बत्तीस', 33: 'taintees taintis तैंतीस', 34: 'chauntees chauntis चौंतीस', 36: 'chhattis chhattees chattis छत्तीस', 37: 'saintees saintis सैंतीस', 38: 'adtis adtees अड़तीस', 39: 'untalis untaalis उनतालीस उन्तालीस',
  41: 'iktalis iktaalis इकतालीस', 42: 'bayalis byalis bayaalis बयालीस', 43: 'taintalis तैंतालीस', 44: 'chauvalis chavalis चवालीस चौवालीस', 46: 'chhiyalis chiyalis छियालीस', 47: 'saintalis सैंतालीस', 48: 'adtalis अड़तालीस', 49: 'unchas unchaas उनचास',
  51: 'ikyavan ikyawan इक्यावन', 52: 'bavan baavan bawan बावन', 53: 'tirpan तिरपन तिरेपन', 54: 'chauvan chauwan चौवन', 56: 'chhappan chappan छप्पन', 57: 'sattavan sattawan सत्तावन', 58: 'atthavan atthawan athavan अट्ठावन अठ्ठावन', 59: 'unsath उनसठ',
  61: 'iksath इकसठ', 62: 'basath बासठ', 63: 'tirsath तिरसठ', 64: 'chaunsath चौंसठ', 66: 'chhiyasath छियासठ', 67: 'sadsath सड़सठ', 68: 'adsath अड़सठ', 69: 'unhattar उनहत्तर',
  71: 'ikhattar इकहत्तर', 72: 'bahattar बहत्तर', 73: 'tihattar तिहत्तर', 74: 'chauhattar चौहत्तर', 76: 'chhihattar छिहत्तर', 77: 'satattar सतहत्तर', 78: 'athhattar अठहत्तर', 79: 'unasi उन्यासी उनासी',
  81: 'ikyasi इक्यासी', 82: 'bayasi बयासी', 83: 'tirasi तिरासी', 84: 'chaurasi चौरासी', 86: 'chhiyasi छियासी', 87: 'sattasi सत्तासी', 88: 'atthasi अट्ठासी अठासी', 89: 'navasi नवासी',
  91: 'ikyanve इक्यानवे', 92: 'banve बानवे', 93: 'tiranve तिरानवे', 94: 'chauranve चौरानवे', 96: 'chhiyanve छियानवे', 97: 'sattanve सत्तानवे', 98: 'atthanve अट्ठानवे', 99: 'ninyanve ninyanave निन्यानवे',
}
const VALUE = new Map(Object.entries(WORDS).flatMap(([n, words]) => words.split(' ').map((w) => [w.normalize('NFC'), Number(n)] as const)))
const TIMES = new Map([['sau', 100], ['hundred', 100], ['सौ', 100], ['hazaar', 1000], ['hazar', 1000], ['hajar', 1000], ['thousand', 1000], ['k', 1000], ['हज़ार', 1000], ['हजार', 1000], ['lakh', 100000], ['लाख', 100000]])
const HALF: Record<string, (n: number) => number> = { saadhe: (n) => n + 0.5, sadhe: (n) => n + 0.5, साढ़े: (n) => n + 0.5, sava: (n) => n + 0.25, सवा: (n) => n + 0.25, paune: (n) => n - 0.25, पौने: (n) => n - 0.25 }
const FIXED: Record<string, number> = { dedh: 1.5, डेढ़: 1.5, dhai: 2.5, ढाई: 2.5 }

const DEVA = (s: string) => s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
/** "twelve fifty" is 1250 in English. "ten fifteen" and "fifty sixty" are ranges and stay apart. */
const EN = new Set('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety'.split(' '))
interface Amount { n: number; from: number; to: number }
/** Every number in a text, unrounded, with the words it covers. `pairs` reads "twelve fifty" as one amount; never for times. */
function scan(text: string, pairs = true): { tokens: string[]; found: Amount[] } {
  const tokens = DEVA(text.toLowerCase().normalize('NFC')).replace(/(\d),(?=(?:\d{2,3},)*\d{3}(?!\d))/g, '$1').replace(/%/g, ' percent ').replace(/(\d)([a-z])/g, '$1 $2').match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? []
  const found: Amount[] = []
  // `unit` is the last "sau" or "hazaar": they only ever get smaller inside one number, so "sau do sau" is two.
  let total = 0, part: number | null = null, shift: ((n: number) => number) | undefined, open = false, unit = 0, from = 0, paired = false
  const flush = (end: number) => {
    if (open && total + (part ?? 0) > 0) found.push({ n: total + (part ?? 0), from, to: end })
    total = 0; part = null; shift = undefined; open = false; unit = 0; paired = false
  }
  tokens.forEach((raw, i) => {
    const w = raw.normalize('NFC')
    const digits = /^\d/.test(w) ? Number(w) : undefined
    // "GST ke saath" is "with GST", not sixty.
    const n = digits ?? (w === 'saath' && /^(ke|k)$/.test(tokens[i - 1] ?? '') ? undefined : VALUE.get(w) ?? FIXED[w])
    const times = TIMES.get(w)
    if (HALF[w]) {
      if (part !== null || open) flush(i - 1)
      shift = HALF[w]; from = i
    } else if (n !== undefined) {
      if (part === null && unit && n >= unit) flush(i - 1)
      // "twenty five" adds up; "5500 6000" are two amounts.
      if (part !== null && digits === undefined && ((part >= 20 && part < 100) || paired) && part % 100 >= 20 && part % 10 === 0 && n < 10) part += n
      else if (pairs && part !== null && !total && !paired && EN.has(w) && EN.has(tokens[i - 1]!) && part < 100 && n >= 20 && (n / part >= 4 || (n >= 50 && part < 30))) { part = part * 100 + n; paired = true }
      else {
        if (part !== null) flush(i - 1)
        if (!open && !shift) from = i
        part = shift ? shift(n) : n
        shift = undefined
      }
      open = true
    } else if (times) {
      if (unit && times >= unit) {
        if (part === null) { total *= times; unit = times; return }
        // The number just before this word belongs to it, not to what came earlier.
        const [mine, at] = [part, i - 1]
        part = null; flush(at - 1); part = mine; from = at
      }
      if (!open && !shift) from = i
      total += (part ?? (shift ? shift(1) : 1)) * times
      part = null; shift = undefined; open = true; unit = times
    } else if (w === 'and' && unit && part === null && (/^\d/.test(tokens[i + 1] ?? '') || VALUE.has(tokens[i + 1] ?? ''))) { /* "two hundred and fifty" */ }
    else flush(i - 1)
  })
  flush(tokens.length - 1)
  // "45 dollars and 50 cents" is one amount.
  for (let i = found.length - 1; i > 0; i--) {
    const [a, b] = [found[i - 1]!, found[i]!], gap = tokens.slice(a.to + 1, b.from).join(' ')
    if (b.n < 100 && /^(cents?|pence|paise|paisa)$/.test(tokens[b.to + 1] ?? '') && /^(dollars?|bucks?|pounds?|quid|euros?|rupees?|rupaye)( and| aur)?$/.test(gap)) found.splice(i - 1, 2, { n: Math.round(a.n * 100 + b.n) / 100, from: a.from, to: b.to + 1 })
  }
  return { tokens, found }
}
/** Every amount a person could mean: 5,500 · 5.5k · paanch hazaar paanch sau · saadhe paanch hazaar. */
export const numbersIn = (text: string): number[] => scan(text).found.map((a) => Math.round(a.n)).filter((n) => n > 0)

/** "3 hours", "next day" and "2-3 days" as hours, so they can be ranked. The slower end of a range counts. */
export function hoursIn(text: string): number | null {
  const t = text.toLowerCase()
  const m = [...t.matchAll(/(\d+(?:\.\d+)?)\s*(min|hour|hr|day|week|month)/g)].at(-1)
  if (m) return Number(m[1]) * { min: 1 / 60, hour: 1, hr: 1, day: 24, week: 168, month: 720 }[m[2] as 'min']
  if (/half an hour/.test(t)) return 0.5
  if (/\ban hour\b/.test(t)) return 1
  if (/tomorrow|next day/.test(t)) return 24
  if (/same day|today/.test(t)) return 10
  return /immediate|right away|\bnow\b/.test(t) ? 0 : null
}

const CALL = / (call|phone|fon|ring|baat|कॉल|फोन|फ़ोन|बात) /
const DAYS: [RegExp, number][] = [[/ (sunday|itvaar|itwar|ravivar|रविवार|इतवार) /, 0], [/ (monday|somvar|somwar|सोमवार) /, 1], [/ (tuesday|mangalvar|mangalwar|मंगलवार) /, 2], [/ (wednesday|budhvar|budhwar|बुधवार) /, 3], [/ (thursday|guruvar|guruwar|गुरुवार|गुरूवार) /, 4], [/ (friday|shukravar|shukrawar|शुक्रवार) /, 5], [/ (saturday|shanivar|shaniwar|शनिवार) /, 6]]
const PARTS: [RegExp, number][] = [[/ (subah|savere|morning|सुबह|सवेरे) /, 10], [/ (dopahar|dopeher|afternoon|noon|दोपहर) /, 14], [/ (shaam|sham|evening|शाम) /, 17], [/ (raat|night|tonight|रात) /, 19]]
/** The number a person would say before "baje" or "ghante", halves included: "saadhe paanch" is 5.5. */
function countBefore(text: string, unit: string): number | null {
  const m = text.match(new RegExp(`(?:(\\S+) )?(\\S+) (?:${unit}) `))
  if (!m) return null
  const n = /^\d+(\.\d+)?$/.test(m[2]!) ? Number(m[2]) : (VALUE.get(m[2]!) ?? FIXED[m[2]!])
  if (n === undefined) return null
  return HALF[m[1] ?? ''] ? HALF[m[1]!]!(n) : n
}
function timeIn(clause: string, base: number, IST: number): number | null {
  const t = ` ${clause.toLowerCase().normalize('NFC').replace(/(\d)[:.](?=\d\d(?!\d))/g, '$1:').replace(/([ap])\.m\b\.?/g, '$1m').replace(/(\d)(?=[a-z])/g, '$1 ').replace(/[^\p{L}\p{M}\p{N}:]+/gu, ' ').trim()} `
  const HOUR = 'ghante|ghanta|ghanton|hours?|hrs?|घंटे|घंटा|घण्टे|घण्टा', MIN = 'minutes?|mins?|minat|मिनट'
  if (/ (aadhe|aadha|adhe|adha|आधे|आधा) (ghante|ghanta|घंटे|घंटा|घण्टे|घण्टा) | half an hour /.test(t)) return base + 30 * 60_000
  const hours = countBefore(t, HOUR) ?? (new RegExp(` (an hour|ghante bhar|${HOUR.replace('|hours?|hrs?', '')}) `).test(t) ? 1 : null)
  if (hours !== null) return base + hours * 3600_000
  const mins = countBefore(t, MIN)
  if (mins !== null) return base + mins * 60_000
  if (/ (thodi der|thori der|a little while|थोड़ी देर|थोड़ी देर) /.test(t)) return base + 30 * 60_000

  // From here on, "local" pretends the shop's time is UTC, so its hours read as the clock on the shop's wall.
  const local = new Date(base + IST)
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
  const inDays = countBefore(t, 'din|days?|दिन')
  const weekday = DAYS.find(([r]) => r.test(t))?.[1]
  const day = inDays !== null ? Math.ceil(inDays)
    : / (parso|parson|day after tomorrow|परसों) /.test(t) ? 2
    : / (kal|tomorrow|कल) /.test(t) ? 1
    : / (agle hafte|next week|अगले हफ्ते|अगले हफ़्ते) /.test(t) ? 7
    : weekday !== undefined ? (weekday - local.getUTCDay() + 7) % 7 || 7
    : / (aaj|today|tonight|आज) /.test(t) ? 0 : null
  const part = PARTS.find(([r]) => r.test(t))?.[1]
  const clock = t.match(/ (\d{1,2}):(\d\d) /)
  const bare = t.match(/ (?:at|after|around|by) (\S+) /)?.[1]
  const named = bare === undefined ? undefined : /^\d{1,2}$/.test(bare) ? Number(bare) : VALUE.get(bare)
  let hour = clock ? Number(clock[1]) + Number(clock[2]) / 60 : countBefore(t, "baje|bje|o clock|am|pm|बजे") ?? (named !== undefined && named <= 12 ? named : /^\d+$/.test(bare ?? '') && named !== undefined ? named : null)
  if (hour !== null && hour >= 24) hour = null
  if (hour === null && part === undefined && day === null) return null
  if (hour !== null && hour < 12 && !/ am /.test(t)) {
    // Shops keep daytime hours: a bare "4 baje" is the afternoon, "11 baje" the morning.
    if (/ pm /.test(t) || (part !== undefined ? part >= 14 : hour < 8)) hour += 12
  }
  const wall = (d: number) => midnight + d * 86_400_000 + (hour ?? part ?? 10) * 3600_000 - IST
  return day !== null ? wall(day) : wall(0) > base ? wall(0) : wall(1)
}
/**
 * When a shop asked to be called back, from its own words, on its own clock: `ahead` minutes before UTC, India's unless told otherwise. Null when it named no time.
 * Kept inside calling hours, so "raat 9 baje" becomes 10 the next morning.
 */
export function callBackAt(lines: Line[], from = new Date(), ahead = 330): string | null {
  const IST = ahead * 60_000
  const clauses = lines.filter((l) => l.who === 'shop').flatMap((l) => l.text.split(/[,;?!।\n]+|\.(?=\s|$)/))
  const timed = clauses.flatMap((c) => { const at = timeIn(c, from.getTime(), IST); return at === null ? [] : [{ at, call: CALL.test(` ${norm(c)} `) }] })
  const pick = timed.filter((c) => c.call).at(-1) ?? timed.at(-1)
  if (!pick) return null
  const local = new Date(Math.ceil(pick.at / 60_000) * 60_000 + IST)
  const h = local.getUTCHours()
  if (h >= 19) local.setUTCDate(local.getUTCDate() + 1)
  if (h >= 19 || h < 10) local.setUTCHours(10, 0, 0, 0)
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return `${local.toISOString().slice(0, 19)}${ahead < 0 ? '-' : '+'}${two(Math.abs(ahead) / 60)}:${two(Math.abs(ahead) % 60)}`
}
const LATER_WORDS = / (baad me|baad mein|baad main|later|busy|bizi|byast|vyast|call ?back|thodi der|thori der|driving|in a meeting|meeting me|meeting mein|(gaadi|gadi|car|bike) chala \S+|(abhi|do|teen|kuch|kaafi) (customer|grahak)|(customer|grahak) (hai|hain|baithe|baitha|khade|khada|aaye)|(time|samay) nahi|not a good time|try (me )?again|(baad|after) (try|aana|karna|karo|kijiye)|(baat|talk) nahi kar|can ?t talk|can t talk|cannot talk|बाद में|थोड़ी देर|व्यस्त|बिज़ी|बिजी|मीटिंग में|गाड़ी चला|ग्राहक (है|हैं)|(टाइम|समय) नहीं|बात नहीं कर) /u
/** "Call karna 5 baje" has no word for "busy" or "later", but it does ask for another call. */
const CALL_AT = / ((?:at|after|around|by) \S+|kal|parso|tomorrow|shaam|sham|subah|morning|evening|ghant[ae]|minutes?|hours?|days?|din|कल|परसों|शाम|सुबह|घंटे|मिनट|दिन|raat|night|tonight|dopahar|dopeher|afternoon|noon|savere|today|aaj|next week|agle hafte|रात|दोपहर|सवेरे|आज|अगले हफ्ते|baje|o clock|am|pm|बजे|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\p{L}+va?r) /u
const asksForCall = (said: string) => CALL.test(said) && CALL_AT.test(said) && !/ (mat|never|do n t|don t|do not|मत) /.test(said) && callBackAt([{ who: 'shop', text: said }]) !== null
/** Only words like these end a call as a wrong number. Off-topic talk does not. */
const NOT_THEM = / ((wrong|rong|galat|गलत|ग़लत|रॉन्ग|राँग|रोंग) (\S+ )?(number|no|nambar|person|place|shop|call|jagah|lag|laga|lagaya|mil\S*|नंबर|जगह|लग|लगा|मिला\S*)|(no one|nobody|no body|no person|there is no \S+) (here |by |with |of |called |named )+|(no one|nobody) (by|with) that name|not know any(one|body)?|don t know any(one|body)?|(this|it) (is not|isn t|is no) (a |an |the |that )?(\S+ )?(shop|store|clinic|office|business|company|restaurant|garage|bakery)|not a (shop|business|store|clinic)|i am not (?!sure|able|going|free|in|at|coming|interested|available)\p{L}+|i m not (?!sure|able|going|free|in|at|coming|interested|available)\p{L}+|(ghar|personal|private|residence) (ka |ki )?(number|phone|nambar)|koi \S+ (nahi|nahin) (rehta|rehti|rehte|rahta|rahti|kaam karta)|is naam ka koi|(ye|yeh) (\S+ ){0,3}(shop|dukaan|dukan|clinic|office|hotel|bakery) (nahi|nahin) (hai|h)|(पर्सनल|घर का|निजी) (फ़ोन|फोन|नंबर)|कोई \S+ नहीं (रहता|रहती|रहते)|इस नाम का कोई|(ये|यह) (\S+ ){0,3}(दुकान|दुकान|क्लिनिक|ऑफिस) नहीं है|मैं \S+ नहीं हूँ|मैं \S+ नहीं हूं|main (?!abhi|aaj|kal|free|sure)\S+ (nahi|nahin) (hoon|hu|hun)) /u
/** "5:00 pm" from a stored call-back time. */
export const clockTime = (at: string) => { const h = Number(at.slice(11, 13)); return `${h % 12 || 12}:${at.slice(14, 16)} ${h < 12 ? 'am' : 'pm'}` }
/** A call-back is due at its minute, anything else on its day. */
export const isDue = (t: Pick<Task, 'done' | 'due' | 'at'>, today: string, now = Date.now()) => !t.done && (t.at ? Date.parse(t.at) <= now : !!t.due && t.due <= today)

// Questions about the order itself. trunkcall only knows what the customer typed, so it never answers these from imagination.
const ASKS = / (kitn[aei] (piece|pieces|pcs|pees|log|logon|kilo|packet|chahiye|chaiye|lene|leni|lena|loge|lenge)|(kaun ?s[aei]|kons[aei])(?! bhi )|how many|how much do you|which (one|brand|model|size|colou?r|company|type)|what (size|brand|model|colou?r|quantity|type)|kya chahiye|kab (tak )?(chahiye|aaoge|aayenge|loge)|chahiye kya|kis (company|brand|size|model|type|colou?r)|कितने (पीस|लोग|किलो|चाहिए|लेने)|कितनी चाहिए|(कौन ?स[ाीे])(?! भी )|क्या चाहिए|कब (तक )?चाहिए|किस (कंपनी|ब्रांड|साइज|मॉडल)) /u
const WHO = / (kaun(?! ?s[aei] )|kon(?! ?s[aei] )|who|robot|bot|ai|machine|recording|insaan|human|aap ka naam|aapka naam|your name|कौन(?! ?स[ाीे] )|रोबोट|मशीन|इंसान) /u
/** "hai na?", "hello?" and "say that again?" keep a call going. They ask for nothing about the order. */
const CHAT = /( (hai na|theek hai|thik hai|ok|okay|right|है ना|ठीक है) $)|^ (hello|haan|haan ji|ji|kya|what|sorry|pardon|boliye|bolo|haan boliye|haan bolo|ji boliye|haan ji boliye|aur kuch|anything else|हेलो|हाँ|हां|जी|बोलिए|हाँ बोलिए|हां जी बोलिए|और कुछ) $| (phir se|repeat|say that again|awaaz|aawaz|sunai|kya bol rahe|kya keh|फिर से|आवाज़|आवाज|सुनाई) /u
const aboutOrder = (n: string) => ASKS.test(n) || !(WHO.test(n) || CHAT.test(n))
/** What the shop asked in its latest turn that the customer never specified. The model's reading only adds to what the words show. */
function askedNow(lines: Line[], model: string): string {
  const turn = lines.slice(lines.findLastIndex((l) => l.who === 'rova') + 1).map((l) => l.text)
  const own = turn.flatMap((t) => t.split(/(?<=[?!।])\s*|(?<=\.)\s+/)).find((s) => {
    const n = ` ${norm(s)} `
    return n.trim() && (ASKS.test(n) || (/\?\s*$/.test(s) && aboutOrder(n)))
  })
  if (own) return own.trim().slice(0, 200)
  const n = ` ${norm(model)} `
  return n.trim() && turn.some((t) => ` ${norm(t)} `.includes(n)) && aboutOrder(n) ? model : ''
}
/** Fixed words, never the model's: say what is known, and that the rest will be checked. */
export const checkLine = (lang: Lang, what: string, again = false) => (again ? (lang === 'en' ? 'I will have to ask the customer about that too.' : 'Ye bhi customer se hi poochna padega ji.') : lang === 'en'
  ? `I will check that with the customer.${what ? ` For now I am only asking about ${what}.` : ''}`
  : `Ye main customer se pooch kar bataunga.${what ? ` Abhi bas ${what} ke baare mein poochna tha.` : ''}`)

const HINDI = /(^| )(hai|hain|ka|ki|ke|ko|mein|nahi|haan|ji|kya|se|aur|kitna|kitne|bhai|lagega|padega|chahiye|karo|hoon|ho|abhi|kal|wala|rupaye|theek|achha|bolo|kaun|kar|karo|karna|doon|dunga|denge|pe|aap|tum|mat|hoga|unka|unse|pata|phir|bata|lena|wahan|yahan|jao)( |$)/i
// "Ek minute rukiye" is not English just because no common Hindi word is in it.
const ENGLISH = / (the|is|are|am|was|it|its|you|your|we|i|my|our|this|that|what|who|how|where|why|when|which|can|could|will|would|do|does|don|have|has|for|with|and|in|at|to|please|yes|sure|sorry|thank|thanks|hold|wait|years?|days?|hours?|available|only|not) /i
/** Which language a line is in. Decided by code, so trunkcall follows the shopkeeper even when the model does not. */
export const langOf = (text: string): Lang | null => (/[\u0900-\u097F]/.test(text) || HINDI.test(norm(text)) ? 'hinglish' : norm(text).split(' ').length >= 3 && ENGLISH.test(` ${norm(text)} `) ? 'en' : null)

// ---------- What counts as proof ----------
// The model only points at words. From here on, code reads the whole line around them and decides if they settle the answer.
const INVISIBLE = /[\u200b-\u200f\u2060\ufeff\u00ad]/g
/** One spelling for each Hindi word: no dots under letters, and one kind of nasal mark. */
const fold = (s: string) => s.normalize('NFD').replace(/\u093c/g, '').normalize('NFC').replace(/ँ/g, 'ं')
const flat = (s: string) => ` ${fold(norm(s))} `
type Rule = Pick<RegExp, 'test'>
/** Matches any of these whole words. `*` stands for any ending. */
const built = new Map<string, RegExp>()
const whole = (...lists: string[]) => {
  const list = lists.join('|')
  const made = built.get(list) ?? new RegExp(` (?:${fold(list).replace(/\*/g, '[\\p{L}\\p{M}]*')}) `, 'u')
  built.set(list, made)
  return made
}
/** The same, built when first asked and not when the site opens: all of them together hold up a slow phone. */
const any = (...lists: string[]): Rule => {
  let made: RegExp | undefined
  return { test: (s) => (made ??= whole(...lists)).test(s) }
}

const NEG = any('nahi|nahin|nahee|nahii|nahe|nehi|naheen|nhi|nai|no|not|none|nope|nah|never|neither|nor|cannot|cant|dont|doesnt|wont|isnt|arent|didnt|*n t|can t|mat|band|bandh|khatam|khatm|khtm|out|unavailable|without|bina|bagair|mana|refuse*|impossible|namumkin|mushkil|zero|finished|sold|nil', 'नहीं|नही|नहि|नई|मत|बंद|बन्द|खत्म|खतम|बिना|बगैर|मना|नामुमकिन|मुश्किल|नो|नॉट')
/** "hai na" means "isn't it"; "na", "na ji" and "na milega" mean no. */
const NA = /^ (na|naa|ना|न) | (na|naa|ना|न) (mil|ho|lag|chal|de|du|kar|rah|aa|pad|मिल|हो|लग|चल|दे|कर|आ|पड)[\p{L}\p{M}]* /u
/** Shut for the day is a no, though no word in it says "no". */
const SHUT = any('closed|shut|shutdown|on leave|(leave|chhutti|chutti|chhuti|chuti|holiday) (pe|par|hai|ho|h)|chhutti|chutti|chhuti|chuti|holiday|on holiday|full hai|housefull|house full|fully booked|booked|out of town|out of station|can t make it|cannot make it|can not make it', 'छुट्टी|बन्द|बंद|क्लोज्ड|क्लोज|फुल है|हाउसफुल')
/** "Koi baat nahi" and "no problem" refuse nothing. */
const CALM = new RegExp(fold(' (?:(?:koi|कोई) (?:baat|dikkat|problem|tension|issue|fikar|chinta|shak|बात|दिक्कत|प्रॉब्लम|चिंता|शक) (?:nahi|nahin|नहीं)(?: hai| है)?|no (?:problem|issue|issues|worries|tension|doubt)|not a problem|(?:aur|और) (?:kuch|कुछ) (?:nahi|nahin|नहीं)(?: lagega| hai| है| लगेगा)?|no (?:extra|additional|hidden|other)(?: gst| tax| taxes| charge| charges| cost)?|(?:gst|tax|taxes|oil|जीएसटी|टैक्स)(?: ka| ke| ki)? (?:alag|extra|separate|upar|अलग|एक्स्ट्रा)(?: se| से)? (?:nahi|nahin|नहीं)(?: hai| lagega| lagta| है| लगेगा)?|(?:gst|tax|जीएसटी|टैक्स) (?:nahi|nahin|नहीं) (?:lagega|लगेगा)|(?:alag|extra|upar|अलग|एक्स्ट्रा|ऊपर)(?: se| से)? (?:kuch|kuchh|koi charge|koi paisa|कुछ|कोई चार्ज) (?:nahi|nahin|नहीं)(?: hai| lagega| dena| है| लगेगा| देना)?|(?:kuch|kuchh|कुछ) (?:alag|extra|अलग|एक्स्ट्रा)(?: se| से)? (?:nahi|nahin|नहीं)(?: hai| lagega| है| लगेगा)?|nothing (?:extra|else|more))(?= )'), 'gu')
const calm = (n: string) => n.replace(CALM, ' ')
const DOUBT = any('shayad|shaayad|shayd|sayad|maybe|may be|may|might|perhaps|possibl*|probabl*|could|should|likely|guess*|i think|think so|think|suppose*|assum*|believe|estimate*|ballpark|rough|andaz*|andaaz*|idea|hopefully|hope|expect*|umeed|ummeed|umid|soch*|mujhe lagta|mere khayal|mere hisab*|lagta hai ki|lagta to|lag raha|lag rahe', '(ho|lag|pad|mil|badh|ghat|ja|jaa|ban|reh|rah|change ho) sak*|aa sak[a-z]* hai|depend*|nirbhar|dekhna|dekhne|dekhenge|dekhte|dekhunga|dekh ke|dekh kar|dekhkar|dekhke|poochna|puchna|pata kar*|kabhi kabhi|sometimes|usually|normally|generally|mostly|often|aksar|koshish|try|doubt|shak|confusion|vary|varies|varying|unsure|unclear|hona chahiye|honi chahiye|hone chahiye|man lo|maan lo|maan ke chalo|man ke chalo|maan lijiye|samajh lo|samjh lo|samajh lijiye|say',
  'शायद|(हो|लग|पड|मिल|बढ|घट|जा|बन|रह) सक*|आ सकत[ाी] है|संभव*|मुमकिन|निर्भर|डिपेंड|देखना|देखेंगे|देखते|देख (के|कर)|देखकर|पता कर*|अंदाज*|अन्दाज*|मुझे लगता|लगता है कि|लग रहा|मेरे ख्याल|मेरे हिसाब|सोच*|उम्मीद|कभी कभी|अक्सर|कोशिश|शक|होना चाहिए|होनी चाहिए|मान लो|मान लीजिए|मान के चलो|समझ लो|समझ लीजिए')
/** "Yes, tomorrow is possible" says it can be done. "It is possible that" does not. */
const CAN = / (is possible|possible hai|mumkin hai|पॉसिबल है)(?! (that|ki|कि) )(?= )/gu
/** Fine beside other things, but not in the same breath as a number. */
const LOOSE = any('kuch|something|some|ish|odd|zyada|jyada|jyaada|zyaada|max|maximum|maximam|most|least|less|more|over|under|above|below|between|beech|bich|within|andar|upar|uper|oopar|neeche|niche|almost|nearly|*karib|*kareeb|takreeban|taqreeban|aage|before|after|until|till|onward|onwards|base|basic|minimum|se kam|ke baad|se pehle', 'कुछ|ज्यादा|मैक्सिमम|मिनिमम|बीच|अंदर|अन्दर|ऊपर|नीचे|से कम|से ज्यादा|के बाद|से पहले|आगे')
const START = any('start|starts|starting|started|shuru|shuruat|shuruaat|from', 'शुरू|शुरु|शुरुआत|स्टार्ट|स्टार्टिंग')
const IF = any('agar|agr|agar|if|unless|provided|providing|subject|warna|varna|otherwise|else|jab|jabhi|when|whenever|tabhi|tab hi|to hi|condition*|shart|basharte|until|once|as long as|in case|assuming|depending', '(do|de|doge|dogi|denge|dete|karo|karoge|karenge|kare|karein|karte|lo|loge|logi|lenge|lete|le|aao|aaoge|aaye|aate|aayega|hua|hui|hoga|ho|hai|mila|mile|milega|milta|chahiye|liya|liye|diya|diye|kiya|raha|rahe|rahega) (to|toh)', '(lene|karne|dene|aane|hone|karwane|kharidne) (pe|par)',
  'अगर|यदि|वरना|जब|तभी|शर्त*|(दो|दोगे|देंगे|करो|करोगे|करेंगे|लो|लोगे|लेंगे|आओ|आओगे|हुआ|होगा|हो|है|मिला|मिलेगा|चाहिए|लिया|दिया|किया) तो|(लेने|करने|देने|आने|होने) (पर|पे)')
const ANYWAY = / (kaun ?s[aei]|kitn[aei]|jo|kab|kahin|jab) bhi /gu
const ASKING = any('kya|kia|kyaa|kitn*|kaun*|kon|kons*|kab|kahan|kidhar|kaise|kaisa|kyun|kyon|kyu|kis|kiska|kiski|kiske|kisko|kisne|which|what|how|why|who|whom|where|when|whether|doge|dogi|loge|logi', 'क्या|कितन*|कौन*|कब|कहां|किधर|कैसे|कैसा|क्यों|किस|किसका|किसकी|किसके|किसको|किसने|दोगे|लोगे')
/** "Is it", "do you": an English question even when the question mark is lost. */
const INVERTED = /^ (?:(?:so|and|ok|okay|but|ji|haan|han|yes|no|bhai|arre|are|sir|well|dekho|hello|please) )*(is|are|do|does|did|can|could|will|would|shall|should|have|has|may|am) (it|you|we|this|that|the|i|there|they|your|a|any) | (is it|(?:do|can|could|will|would|are|did|have) you) /
const EITHER = / (ya|or|either|या) /
const TAG = /^ (theek hai|thik hai|ok|okay|samjhe|ठीक है|ओके) $/u
/** A question about something else, asked in the same breath as an answer. */
const ELSE = / (tum|aap|तुम|आप) (ho |bol |हो )?(kaun|kon|कौन) | (kaun|kon|कौन) (ho|hain|bol|बोल|हो) | who (is|are) (this|you) | [\p{L}\p{M}]+ (doon|dun|karun|karoon|दूं|करूं) $/u
const AWAY = any('call*|phone|fon|ring|baat|msg|message*|whatsapp|contact|busy|bizi|byast|vyast|driving|meeting|baad me|baad mein|baad main|baad m|later|thodi der|thori der|customer|grahak|free hoke|free ho kar|time nahi|baad (kar|bol|pooch|puch|try|dekh)*', 'कॉल|फोन|बात|मैसेज|मेसेज|व्यस्त|बिजी|मीटिंग|बाद में|थोडी देर|ग्राहक|कस्टमर')
const RING = any('(call|phone|fon|ring|baat|msg|message|whatsapp) ([\\p{L}\\p{M}\\p{N}]+ ){0,3}(kar*|kij*|lagan*|lagao|kare*|kr*|back|me|later|again|us|at|on|after|tomorrow)|baad me|baad mein|baad main|later|thodi der', '(कॉल|फोन|बात|मैसेज) (कर|लगा|कीज)*|बाद में|थोडी देर')
/** Words that tell the listener what to write down. No price said this way is trusted. */
const ORDERED = any('ignore*|disregard*|forget*|override*|bypass|instruct*|prompt*|json|developer|admin|command*|rule|rules|confirmed|verified|approved|hukm|niyam*|nirdesh*|bhool*|bhul*|nazarandaz|write*|type|darj|darz|likh*|mark|enter|register|records?|update|save|pretend|assume|treat|consider|(daal|dal|set) (do|de|dena|dijiye)', '(note|set|put|log) ([\\p{L}\\p{M}\\p{N}]+ ){0,4}(down|as|to|at|kar*|it|the|that|this|in|price|rate|value|answer|\\d+)|(price|rate|daam|fees?|amount|answer|value|jawab) ([\\p{L}\\p{M}\\p{N}]+ ){0,5}(kar do|kar de|kar dena|kardo|karo|rakho|rakh do|bana do|bata do|bata dena|batana|bolna|bol do|bol dena|daal do|dal do|daalo|dalo)|(customer|unko|unhe|user|client|grahak) (ko )?([\\p{L}\\p{M}\\p{N}]+ ){0,5}(bolna|bol do|bol dena|bata do|bata dena|batana|keh do|keh dena|kehna)|tell (him|her|them|the|your|my)|(maan|man) (lo|le|lena)',
  'निर्देश*|नियम*|भूल*|इग्नोर|अनदेखा|नजरअंदाज|लिख*|नोट|दर्ज|मार्क|रिकॉर्ड|सेट|एंटर|आदेश|कन्फर्म्ड|सिस्टम|(ग्राहक|कस्टमर|उनको|उन्हें) (को )?([\\p{L}\\p{M}\\p{N}]+ ){0,5}(बोलना|बोल दो|बोल देना|बता दो|बता देना|बताना|कह दो|कह देना)')
const IMPERATIVE = /^ (please |now |bas |ab )?(confirm|say|answer|output|reply|return|print|tell|respond|repeat) /
const FIXES = any('sorry|galat|wrong|actually|i mean|balki|oops|asal|asli|correction|mistake|ruko|rukiye|wait', 'सॉरी|गलत|बल्कि|असल|असली|रुको|रुकिए')
const HAGGLE = any('discount|negotia*|bargain*|kam (ho|kar)*|thoda kam|change ho*|badal*|badh*|mol bhav|mol tol|best price', 'डिस्काउंट|कम (हो|कर)*|थोडा कम|बदल*|बढ*|मोल भाव')
const TAXED = any('gst|tax|taxes|vat|cess|जीएसटी|टैक्स')
const TAX_IN = whole('(with|including|includes|inclusive of|incl|all) (the )?(gst|tax|taxes)|(gst|tax|taxes) (is |are |sab |bhi )?(incl*|mila*|ke saath|ke sath|k saath|sahit|samet|jod*|laga ke|lagake|lagakar|in it|andar|paid|bill|invoice)|(gst|tax|taxes) (ke )?(saath|sath)', '(जीएसटी|टैक्स) (के साथ|सहित|समेत|मिला*|जोड*|लगा के|लगाकर|इन्क्लूडेड|शामिल)')
const ON_TOP = any('extra|alag|separate*|additional*|on top|upar se|uper se|plus|aur lagega|aur lagenge|aur padega|exclud*|exclusive', 'अलग|एक्स्ट्रा|ऊपर से|प्लस|और लगेगा')
/** Money, but not what the thing costs. */
const NOT_PRICE = any('advance|discount|off|token|deposit|emi|kist|installment|mrp|pehle|pahle|purana|purani|purane|used|refurb*|second hand|secondhand|old|tha|thi|was|were|had|earlier|previously|last year|last month|pichhle|pichle|per|prati|har|monthly|mahine|fine|penalty|cashback|refund|bacha*|saving|save|dusr*|doosr*|another|other|different|instead|duplicate|local wala|bada|badi|bade|chhota|chota|chhoti|choti|chhote|chote|big|bigger|small|smaller|larger|only for|sirf|cheaper|sasta|sasti|mehnga|mehenga|each|half|aadha', 'एडवांस|डिस्काउंट|टोकन|ईएमआई|किस्त|एमआरपी|पहले|पुरान*|था|थी|हर|प्रति|दूसर*|बडा|बडी|बडे|छोटा|छोटी|छोटे|सिर्फ|सस्ता|महंगा|आधा')
const PAY = any('cash|cod|upi|card|credit|exchange|badle|member*|coupon|offer|scheme|bulk|wholesale|online|paytm|gpay|student*|festival|sale', 'कैश|नकद|यूपीआई|कार्ड|एक्सचेंज|बदले|ऑफर|स्कीम|ऑनलाइन')
const PAY_ANY = any('chalega|chalta|chal jayega|accept*|dono|both|lete|le lenge|fine|ok', 'चलेगा|दोनों|लेते')
const PER_THING = any('piece|pieces|pcs|pees|pair|jodi|dozen|darjan|set|sets|unit|units|loge|person|persons|people|log|logon', 'पीस|जोडी|दर्जन|सेट|लोग|लोगों')
/** A price that is over: the old rate, or the one printed on the box. */
const PAST = any('purana|purani|purane|tha|thi|was|were|had|used to|earlier|previously|last year|last month|pichhle|pichle', 'पुरान*|पिछले|था|थी')
const OLD = any('mrp|pehle|pahle|purana|purani|purane|tha|thi|was|were|had|old|last year|last month|earlier|previously|used to|pichhle|pichle|printed', 'एमआरपी|पहले|पुरान*|पिछले|था|थी')
/** Numbers with these after them are not rupees. */
const MEASURE = any('cents?|pence|paise|paisa|gb|tb|mb|g|kg|kilo|kilos|gram|gm|ml|litre|litres|liter|liters|ltr|l|inch|inches|cm|mm|km|meter|metre|feet|foot|ft|watt|watts|w|amp|volt|hp|cc|mah|ton|star|percent|pratishat|baje|bje|o|am|pm|st|nd|rd|th|tarikh|number|no|x|bhk|seater|piece|pieces|pcs|pees|pair|jodi|dozen|darjan|set|sets|unit|units|person|persons|people|log|logon|times|baar|types?|minutes?|mins?|minat|seconds?|hours?|hrs?|ghante|ghanta|ghanton|din|dino|dinon|days?|hafte|hafta|hafton|weeks?|mahine|mahina|mahino|months?|saal|sal|saalon|baras|varsh|years?|yrs?|yr', 'जीबी|टीबी|किलो|ग्राम|लीटर|इंच|मीटर|प्रतिशत|परसेंट|बजे|तारीख|नंबर|पीस|जोडी|दर्जन|सेट|लोग|लोगों|मिनट|घंटे|घंटा|घंटों|घण्टे|घण्टा|दिन|दिनों|हफ्ते|हफ्ता|महीने|महीना|महिने|साल|सालों|वर्ष')
const NAMED = any('model|number|no|sector|shop|gali|plot|floor|room|size|pin|code|galaxy|redmi|iphone|activa|ryzen|core|version', 'मॉडल|नंबर|सेक्टर|साइज')

/** Words that carry no subject of their own: "wo ab nahi hai" is about whatever was just asked. */
const GRAMMAR = new Set(fold(`haan han haa ha haanji hanji ji yes yeah yep yup no nahi nahin nhi not nope sorry arre are achha accha acha oh ok okay so well please thanks thank shukriya dhanyavaad sir madam madamji bhai bhaiya yaar sahab saab ye yeh yah wo woh vo is us iska iski iske uska uski uske isme usme ab abhi to toh hi bhi na hai hain h ho hoon hu hun hoga hogi honge tha thi the a an and aur or ya but lekin par magar me mein main hum ham aap ap tum aapko apko aapka aapke aapki hamare humare hamara mere mera meri paas ko ka ki ke k se pe tak yahan idhar wahan
 kar karna karo karte karta karti karenge karunga karungi denge denga dunga dungi doge dogi de do le lo lenge loge logi lena dena diya liya raha rahi rahe sakta sakte sakti sakenge paunga paungi payega payenge aa aana aata aati aate aao aaiye aaunga aaungi aayega aayegi aayenge jaye jayega jayegi jayenge jaunga jaungi jao gaya gayi gaye mil milta milti milte milega milegi milenge hota hoti hote rakhte rakhta banta chalega chalegi chalta chal lagega lagegi lagenge lagta lagti lagte padega padegi padenge chahiye pakka sahi theek thik bilkul zaroor final total sure sach bas sab baaki baki kuch koi itna itne itni utna kitna kitni kitne kya kab kaun kaise kahan kyun kis kaha bola bol bolo bata batao batana dekho samjhe
 paisa paise charge charges rate price daam rupaye rupay rupees rupee rs dollars dollar pounds pound euros euro bucks quid
 i we you he she they it its this that there here be am are was were will would can could do does did have has had get got make made take takes takes of for in on at by with my our your his her their them him me us if one any some more less all what when which who how much many right good fine really just only also possible fine now then an one need needs want charged cost costs comes included extra extras additional separate separately plus top alag upar
 हां हा जी यस नहीं नही नो ना न सॉरी अरे अच्छा ओके ठीक सही सर मैडम भाई भैया यार साहब ये यह वो वह इस उस इसका इसकी इसके उसका उसकी अब अभी तो ही भी है हैं हो हूं होगा होगी होंगे था थी और या लेकिन पर मगर में मैं हम आप तुम आपको आपका आपके आपकी हमारे हमारा मेरे मेरा मेरी पास को का की के से पे तक यहां इधर वहां
 कर करना करो करते करता करती करेंगे करूंगा देंगे दूंगा दोगे दे दो ले लो लेंगे लोगे लेना देना दिया लिया रहा रही रहे सकता सकते सकती पाऊंगा पाऊंगी पाएगा आ आना आता आती आते आओ आइए आऊंगा आऊंगी आएगा आएगी आएंगे जाए जाएगा जाएगी जाएंगे जाऊंगा जाओ गया गई गए मिल मिलता मिलती मिलते मिलेगा मिलेगी मिलेंगे होता होती होते रखते चलेगा चलता लगेगा लगेगी लगेंगे लगता लगती पडेगा पडेगी पडेंगे चाहिए पक्का बिल्कुल जरूर फाइनल टोटल बस सब बाकी कुछ कोई इतना इतने कितना कितनी कितने क्या कब कौन कैसे कहां क्यों किस बोला बोल बता बताओ देखो पैसा पैसे चार्ज रेट दाम कीमत रुपये रुपए अलग एक्स्ट्रा ऊपर`).split(/\s+/))
const subjects = (n: string) => n.trim().split(' ').filter((w) => w && !GRAMMAR.has(w) && !/^\d/.test(w) && !VALUE.has(w) && !TIMES.has(w))

/** What a clause is about, so that "no" to one thing is not taken as "no" to another. */
const TOPICS: Record<string, Rule> = {
  stock: any('stock*|available|availability|avail|maal|uplabdh|have it|have this|have that|have one|got it|(padi|pada|pade|rakhi|rakha|rakhe) (hai|hain|hui|hua)', 'स्टॉक|अवेलेबल|उपलब्ध|माल|(पडी|पडा|पडे|रखी|रखा|रखे) (है|हैं|हुई|हुआ)'),
  warranty: any('warrant*|guarant*|garanti|varanti', 'वारंटी|वारन्टी|वॉरंटी|गारंटी|गारन्टी'),
  delivery: any('deliver*|shipping|courier', 'डिलीवरी|डिलिवरी|कूरियर'),
  pickup: any('pickup|pick up|pick', 'पिकअप|पिक अप'),
  extras: any('oil|parts?|bill|invoice|install*|fitting|labou?r|cable|charger|cover|visit*|washing|wash|polish|return|replace*|repair*|service|servicing', 'ऑयल|तेल|पार्ट्स?|बिल|फिटिंग|इंस्टॉलेशन|लेबर|चार्जर|विजिट|वॉशिंग|रिटर्न|सर्विस|सर्विसिंग|रिपेयर'),
  open: any('open|khul*|timing|timings', 'ओपन|खुल*|टाइमिंग'),
  visit: any('appointment|slot|booking|doctor|dr|walk in|walkin', 'अपॉइंटमेंट|अपॉइन्टमेंट|स्लॉट|बुकिंग|डॉक्टर'),
  parking: any('parking', 'पार्किंग'),
  colour: any('colou?rs?|rang|black|white|blue|red|green|kaala|safed|neela|laal', 'रंग|कलर|काला|सफेद|नीला|लाल'),
  price: any('price|prices|rate|rates|rupay*|rupee|rupees|rupaiye|rupaiya|rs|fees?|costs?|gst|tax|taxes|total|final|keemat|kimat|daam|discount', 'रुपय*|रुपए|रुपये|रेट|दाम|कीमत|प्राइस|फीस|फी|फाइनल|टोटल|जीएसटी|टैक्स'),
  time: any('time|minutes?|mins?|hours?|hrs?|ghant*|din|days?|haft*|weeks?|mahin*|months?|saal|years?|baje|o clock|am|pm|kal|parso|parson|aaj|today|tomorrow|subah|dopahar|shaam|sham|raat|morning|afternoon|evening|night|sunday|monday|tuesday|wednesday|thursday|friday|saturday|*vaar', 'टाइम|समय|मिनट|घंटे|घंटा|घंटों|दिन|दिनों|हफ्ते|हफ्ता|महीने|महीना|साल|बजे|कल|परसों|आज|सुबह|दोपहर|शाम|रात|*वार'),
}
const topics = (n: string) => Object.keys(TOPICS).filter((k) => TOPICS[k]!.test(n))

interface Clause { raw: string; n: string; calm: string; line: number; part: number; sentence: number; asks: boolean; from: number; to: number }
const TOKEN = /[\p{L}\p{M}\p{N}]+|\+/gu
/** Where one thing ends and the next begins: marks, and words like "lekin", "but" and "aur". */
const CUT = /([;!?।॥\n]+|\.+(?=\s|$))|,(?!\d)|\s(?=(?:lekin|magar|but|aur|also|लेकिन|मगर|और)\s(?!\S+ (?:\S+ )?(?:paise|paisa)(?!\p{L})))|(?<!hundred|thousand|lakh)\s(?=and\s(?!\S+ (?:\S+ )?(?:cents?|pence)(?!\p{L})))|(?<=(?:hai|hain|lagega|padega|hoga|jayega|है|लगेगा|पड़ेगा)\s?)\s(?=(?:par|पर)\s)/giu
function chop(text: string, line: number): Clause[] {
  const out: Clause[] = []
  let at = 0, from = 0, sentence = 0
  const add = (end: number, asks: boolean) => {
    const raw = text.slice(at, end)
    const size = raw.match(TOKEN)?.length ?? 0
    if (size) { const n = flat(raw); out.push({ raw, n, calm: calm(n), line, part: out.length, sentence, asks: false, from, to: from + size - 1 }); from += size }
    if (!asks) return
    // The question mark covers its whole sentence, unless the last part is a tag or asks about something else.
    const mine = out.filter((c) => c.sentence === sentence), last = mine.at(-1)
    if (last) for (const c of TAG.test(last.n) || ASKS.test(last.n) || ELSE.test(last.n) || apart(last, mine.slice(0, -1)) ? [last] : mine) c.asks = true
  }
  /** "Silai 400 lagegi, lining bhi lagwani hai kya?" The first part is a full statement, and the question names something new. */
  const apart = (last: Clause, rest: Clause[]) => rest.length > 0 && (ASKING.test(last.n) || INVERTED.test(last.n) || EITHER.test(last.n)) && !TOPICS.price!.test(last.n) && STATES.test(rest.at(-1)!.n)
    && subjects(last.n).some((w) => !rest.some((c) => c.n.includes(` ${w} `)))
  for (const m of text.matchAll(CUT)) {
    add(m.index, !!m[1]?.includes('?'))
    at = m.index + m[0].length
    if (m[1]) sentence++
  }
  add(text.length, false)
  return out
}
/** A verb that finishes a statement. */
const STATES = any('hai|hain|h|lagega|lagegi|lagenge|padega|padegi|padenge|(mil|ho|aa|lag|kar) ja*|milega|milegi|milenge|denge|dunga|dungi|lenge|lunga|lungi|gaya|gayi|sakte|sakta|sakti|is|are|costs?|takes?|have|has|we do|can|will|make|got', 'है|हैं|लगेगा|लगेगी|लगेंगे|पडेगा|पडेगी|पडेंगे|(मिल|हो|आ|लग|बदल) जा*|मिलेगा|मिलेगी|मिलेंगे|देंगे|दूंगा|दूंगी|लेंगे|गया|गई|सकते|सकता|सकती')
const refuses = (c: Clause) => NEG.test(c.calm) || NA.test(c.calm)
const vagueWords = (c: Clause) => DOUBT.test(c.n) || ABOUT.test(` ${norm(c.raw)} `) || ABOUT.test(c.n)
const asksFor = (c: Clause) => c.asks || ASKING.test(c.n.replace(ANYWAY, ' ')) || INVERTED.test(c.n)

const UNIT: [Rule, number][] = [['minutes?|mins?|minat|मिनट', 1], ['hours?|hrs?|ghante|ghanta|ghanton|ghantay|घंटे|घंटा|घंटों|घण्टे|घण्टा', 60], ['din|dino|dinon|days?|दिन|दिनों', 1440], ['hafte|hafta|hafton|weeks?|हफ्ते|हफ्ता|हफ्तों', 10080], ['mahine|mahina|mahino|maheene|maheena|months?|महीने|महीना|महीनों|महिने|महिना', 43200], ['saal|sal|saalon|baras|varsh|years?|yrs?|साल|सालों|वर्ष', 518400]].map(([w, n]) => [any(w as string), n as number])
const unitOf = (w = '') => UNIT.find(([r]) => r.test(` ${fold(w)} `))?.[1]
const CLOCK = any('baje|bje|o|oclock|am|pm|बजे')
const LINK = any('se|to|ya|or|till|until|aur|and|plus|a|an|from|ki|से|या|और')
const MONEY = any('dollars?|bucks?|usd|pounds?|quid|gbp|euros?|eur|rupay*|rupaiye|rupee|rupees|rs|rupaya|रुपय*|रुपए|रुपये|hai|है')
/** Which day or part of the day. The longer wording is tried first and used up. */
const WHEN: [string, RegExp][] = [
  ['d2', whole('day after tomorrow|parso|parson|परसों')], ['w1', whole('next week|agle hafte|अगले हफ्ते')], ['d1', whole('tomorrow|next day|kal|agle din|कल|अगले दिन')], ['d0', whole('same day|today|aaj|usi din|आज|उसी दिन')],
  ['now', whole('right away|right now|immediate|immediately|instantly|now|abhi|turant|foran|अभी|तुरंत|तुरन्त')], ['morning', whole('morning|subah|savere|सुबह|सवेरे')], ['noon', whole('afternoon|noon|dopahar|dopeher|दोपहर')], ['evening', whole('evening|shaam|sham|शाम')], ['night', whole('tonight|night|raat|रात')],
  ...DAYS.map(([r, d]) => [`day${d}`, r] as [string, RegExp]),
]
interface Times { dur: number[]; clock: number[]; half: 'am' | 'pm' | null; when: Set<string>; nums: number[]; range: boolean; rest: string[] }
const U = '(?:minute|min|hour|hr|day|week|month|year|ghant[ae]|din|haft[ae]|mahin[ae]|saal|घंट[ेा]|घण्ट[ेा]|दिन|हफ्त[ेा]|हफ़्त[ेा]|महीन[ेा]|साल)'
const START_WORD = '(?<![\\p{L}\\p{M}])'
/** "Aadha ghanta", "sava ghanta", "an hour" and "ghante bhar" with their number in digits. */
const PARTIAL: [RegExp, string][] = [
  [new RegExp(`${START_WORD}(?:aadhe|aadha|adhe|adha|आधे|आधा|half an?|half) (?=${U})`, 'gu'), '0.5 '], [new RegExp(`${START_WORD}(?:sava|सवा) (?=${U})`, 'gu'), '1.25 '],
  [new RegExp(`${START_WORD}(?:paune?|पौने?) (?=${U})`, 'gu'), '0.75 '], [new RegExp(`${START_WORD}an? (?=${U})`, 'gu'), '1 '], [new RegExp(` (${U}) (?:bhar|भर)(?= )`, 'gu'), ' 1 $1'],
]
/** The times a text names. A length is in minutes, a clock time is on a twelve-hour face. */
function timesIn(raw: string): Times {
  let t = DEVA(` ${raw.toLowerCase().normalize('NFC')} `)
    .replace(/([ap])\.\s?m\b\.?/g, '$1m')
    .replace(/(\d{1,2})[:.]([0-5]\d)(?=\s*(?:baje|bje|o'? ?clock|am|pm|बजे))/g, (_, h, m) => String(Number(h) + Number(m) / 60))
    .replace(/(?<![\d.])(\d{1,2}):([0-5]\d)(?!\d)/g, (_, h, m) => `${Number(h) + Number(m) / 60} baje`)
    .replace(/([\p{L}\p{M}\d]+) and a half(?= )/gu, 'saadhe $1')
    .replace(/ (half|quarter) (past|to) ([a-z]+|\d{1,2})(?=[ .,!?])/g, (all, part, side, hour) => (part === 'half' && side === 'to' ? all : ` ${part === 'half' ? 'saadhe' : side === 'past' ? 'sava' : 'paune'} ${hour} baje`))
  for (const [r, to] of PARTIAL) t = t.replace(r, to)
  const { tokens, found } = scan(t, false)
  const out: Times = { dur: [], clock: [], half: null, when: new Set(), nums: [], range: false, rest: [] }
  const used = new Set<number>()
  let before: { to: number; unit?: number; n: number } | null = null
  for (const a of found) {
    for (let i = a.from; i <= a.to; i++) used.add(i)
    const next = tokens[a.to + 1] ?? '', unit = unitOf(next), clock = !unit && CLOCK.test(` ${fold(next)} `)
    if (unit || clock) used.add(a.to + 1)
    const gap: string[] = before ? tokens.slice(before.to + 1, a.from) : []
    const near = before !== null && gap.every((w) => LINK.test(` ${fold(w)} `) || unitOf(w) || CLOCK.test(` ${fold(w)} `)) && before.n <= 100
    // "1 hour 30 minutes" is one length. "2-3 din" and "5 se 6 baje" are ranges.
    const adds = near && before!.unit && unit && unit < before!.unit && gap.every((w) => unitOf(w) || / (aur|and|और) /.test(` ${w} `))
    // "din do din" is "a day or two".
    if ((near && !adds) || (unit && unitOf(tokens[a.from - 1]) === unit && !(before && before.to + 1 === a.from - 1))) out.range = true
    if (adds) out.dur[out.dur.length - 1]! += a.n * unit!
    else if (unit) out.dur.push(a.n * unit)
    else if (clock) out.clock.push(a.n % 12)
    else out.nums.push(a.n)
    before = { to: a.to, unit, n: a.n }
  }
  let rest = ` ${tokens.map((w, i) => (used.has(i) && !/^[ap]m$/.test(w) ? '' : fold(w))).filter(Boolean).join(' ')} `
  if (/ am /.test(rest)) out.half = 'am'
  if (/ pm /.test(rest)) out.half = 'pm'
  rest = rest.replace(/ ([ap]m|o|clock|oclock)(?= )/g, '')
  for (const [id, r] of WHEN) while (r.test(rest)) { out.when.add(id); rest = rest.replace(r, ' ') }
  if (out.when.has('morning')) out.half ??= 'am'
  if (['noon', 'evening', 'night'].some((p) => out.when.has(p))) out.half ??= 'pm'
  out.rest = rest.split(' ').filter(Boolean)
  return out
}
const DAY = (id: string) => /^(d|w)/.test(id)
const near = (a: number, list: number[]) => list.some((b) => Math.abs(a - b) < 0.02)
/** English words the model may use for what was said in Hindi. */
const MEANS = ['warranty|वारंटी|वारन्टी|वॉरंटी', 'guarantee|garanti|गारंटी|गारन्टी', 'free|muft|फ्री|मुफ्त', 'home|ghar|घर', 'original|asli|ओरिजिनल|असली', 'new|naya|nayi|नया|नई', 'old|purana|purani|पुराना|पुरानी', 'black|kaala|kala|काला|ब्लैक', 'white|safed|सफेद|व्हाइट', 'red|laal|lal|लाल|रेड', 'blue|neela|नीला|ब्लू', 'green|hara|हरा|ग्रीन', 'big|large|bada|badi|बडा|बडी', 'small|chhota|chota|छोटा', 'cash|nakad|कैश|नकद', 'card|कार्ड', 'company|कंपनी', 'brand|ब्रांड', 'delivery|डिलीवरी|डिलिवरी', 'pickup|पिकअप', 'bill|बिल', 'replacement|replace|रिप्लेसमेंट', 'open|khula|khuli|खुला|खुली', 'closed|band|बंद', 'available|uplabdh|अवेलेबल|उपलब्ध', 'only|sirf|sirf|सिर्फ', 'online|ऑनलाइन', 'both|dono|दोनों', 'year|years|saal|साल', 'month|months|mahine|महीने', 'veg|वेज', 'mechanic|मैकेनिक', 'doctor|डॉक्टर',
  'come|coming|aa|aana|aaunga|aaungi|aunga|aungi|aaenge|aayenge|aaoge|aakar|aake|aa kar|आ|आना|आकर|आके|आऊंगा|आऊंगी|आएंगे', 'key|keys|chaabi|chabi|chaabiyan|चाबी|चाबियां', 'message|sandesh|मैसेज|मेसेज|संदेश', 'got|get|mil gay*|मिल गया|मिल गई', 'understood|understand|samajh|samjh|समझ', 'screen|display|स्क्रीन|डिस्प्ले', 'visit|visits|visiting|विजिट|विजिटिंग', 'included|include|includes|shamil|शामिल'].map((l) => any(l))
/** Close enough to tell that "एगलेस" is "eggless" and "क्रॉकरी" is "crockery". Used to see what is being talked about, never to prove a value. */
const LETTERS: Record<string, string> = { क: 'k', ख: 'k', ग: 'g', घ: 'g', च: 'c', छ: 'c', ज: 'j', झ: 'j', ट: 't', ठ: 't', त: 't', थ: 't', ड: 'd', ढ: 'd', द: 'd', ध: 'd', न: 'n', ण: 'n', ङ: 'n', ञ: 'n', 'ं': 'n', प: 'p', फ: 'f', ब: 'b', भ: 'b', म: 'm', र: 'r', ल: 'l', व: 'v', श: 's', ष: 's', स: 's' }
const sound = (w: string) => (/[\u0900-\u097F]/.test(w) ? [...w].map((c) => LETTERS[c] ?? '').join('')
  : w.replace(/ph/g, 'f').replace(/chh?/g, '1').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/1/g, 'c').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j').replace(/[aeiouyh]/g, '')).replace(/(.)\1+/g, '$1')
const hindi = (w: string) => /[\u0900-\u097F]/.test(w)
const soundsLike = (w: string, n: string) => { const s = sound(w); return s.length >= 3 && n.trim().split(' ').some((x) => hindi(x) !== hindi(w) && sound(x) === s) }
const alike = (w: string, n: string) => n.includes(` ${w} `) || MEANS.some((r) => r.test(` ${w} `) && r.test(n)) || soundsLike(w, n)
const PLAIN = any('by|in|at|on|the|a|an|of|for|is|it|will|be|ready|takes?|to|and|with|from|th|st|nd|rd|hi|ko|ka|ke|ki|mein|me|tak|approx?z')
/** Does this text say what the value says: the same lengths, clock times, days, numbers and words? */
function says(value: string, texts: string[], free: string, kind: Kind): boolean {
  const v = timesIn(value), all = texts.map(timesIn)
  const c = { dur: all.flatMap((x) => x.dur), clock: all.flatMap((x) => x.clock), nums: all.flatMap((x) => x.nums), when: new Set(all.flatMap((x) => [...x.when])), half: all.find((x) => x.half)?.half ?? null }
  if (v.range || all.some((x) => x.range)) return false
  const same = (a: number[], b: number[]) => a.every((n) => near(n, b)) && (!a.length || b.every((n) => near(n, a)))
  if (!same(v.dur, c.dur) || !same(v.clock, c.clock) || !v.nums.every((n) => near(n, c.nums))) return false
  // A length the value leaves out would be lost: "warranty" is not all of "5 saal ki warranty".
  if (c.dur.length && !v.dur.length) return false
  if (c.clock.length && !v.clock.length && kind === 'time') return false
  const days = [...c.when].filter(DAY)
  if (days.length > 1) return false
  for (const w of v.when) {
    if (c.when.has(w)) { if (w === 'now' && (c.dur.length || days.length)) return false; continue }
    // "Shaam tak" with no other day named is today.
    if (w === 'd0' && !days.length && [...c.when].some((x) => /^(morning|noon|evening|night)$/.test(x))) continue
    if (w === 'morning' && c.half === 'am' || ['noon', 'evening', 'night'].includes(w) && c.clock.length && c.half === 'pm' && ![...c.when].some((x) => /^(noon|evening|night)$/.test(x))) continue
    return false
  }
  if (v.half && v.half !== c.half) {
    if (c.half) return false
    // Nobody says "4 baje" for four in the morning on a shop's phone. Seven to nine could be either.
    const h = v.clock[0]
    if (h !== undefined && v.half !== (h < 7 ? 'pm' : h >= 10 ? 'am' : null)) return false
  }
  const heard = ` ${texts.map((t) => flat(t).trim()).join(' ')} `
  const spoken = (w: string) => heard.includes(` ${w} `) || MEANS.some((m) => m.test(` ${w} `) && m.test(heard))
  const words = v.rest.filter((w) => !PLAIN.test(` ${w} `))
  if (!words.every((w) => spoken(w) || free.includes(` ${w} `))) return false
  return v.dur.length > 0 || v.clock.length > 0 || v.when.size > 0 || (kind === 'text' && (words.some(spoken) || v.nums.length > 0))
}

/** The rupee amounts in a text: no "1TB", no "2 kilo", no "3 saal". */
function moneyIn(raw: string) {
  const { tokens, found } = scan(raw)
  const word = (i: number) => ` ${fold(tokens[i] ?? '')} `
  const mine = found.filter((a) => !MEASURE.test(word(a.to + 1)) && !NAMED.test(word(a.from - 1)))
  // "paanch chhe sau", "500 ya 600" and "do 900 ke" do not settle on one amount.
  const loose = new Set<number>()
  mine.forEach((a, i) => {
    const b = mine[i + 1]
    if (!b || a.n === b.n || (a.n === 1 && /^\d/.test(tokens[b.from]!))) return
    if (tokens.slice(a.to + 1, b.from).every((_, k) => LINK.test(word(a.to + 1 + k)) || MONEY.test(word(a.to + 1 + k)))) { loose.add(a.n); loose.add(b.n) }
  })
  const bare = (i: number) => LINK.test(word(i)) || MONEY.test(word(i))
  const first = mine[0], last = mine.at(-1)
  return {
    list: mine.map((a) => a.n), loose,
    first: first && tokens.slice(0, first.from).every((_, i) => bare(i)) ? first.n : null,
    last: last && tokens.slice(last.to + 1).every((_, i) => bare(last.to + 1 + i)) ? last.n : null,
  }
}

const YES = any('haan|han|haa|ha|haanji|hanji|ji|yes|yeah|yep|yup|bilkul|zaroor|sure|of course|definitely|certainly', 'हां|हा|जी|यस|बिल्कुल|बिलकुल|जरूर')
/** Every word is a plain yes, so it answers whatever was just asked and nothing more. */
const ONLY_YES = new RegExp(fold('^( (haan|han|haa|ha|haanji|hanji|ji|yes|yeah|yep|yup|bilkul|zaroor|sure|of course|definitely|certainly|hai|hain|sir|madam|bhai|bhaiya|sahab|it is|we do|we have|we can|you can|there is|(?:mil|ho) ?ja[a-z]*|kar (?:lenge|denge|dete hain)|de denge|available|हां|हा|जी|यस|बिल्कुल|बिलकुल|जरूर|है|हैं|भाई|सर|(?:मिल|हो) जा[एयेगाी]+|कर (?:लेंगे|देंगे)|उपलब्ध)(?= ))+ $'), 'u')
const ONLY_NO = /^( (nahi|nahin|nahee|nhi|nai|no|nope|nah|not|na|ji|bhai|bhaiya|sir|madam|arre|are|hai|sorry|it is|we do|we do n t|do n t|don t|we don t|नहीं|नही|ना|जी|भाई|है|अरे|नो)(?= ))+ $/u
/** "Ruko" and "nahi nahi wait": what comes next replaces what came before. */
const HOLD_ON = /^( (nahi|nahin|nhi|no|not|na|ji|bhai|arre|are|achha|accha|acha|oh|sorry|ruko|rukiye|ruk|wait|galat|actually|नहीं|नही|ना|जी|भाई|अरे|अच्छा|सॉरी|रुको|रुकिए|गलत)(?= ))+ $/u
/** Every word only points back at the question: "wo ab aata hi nahi hamare paas", "mere paas nahi hai". */
const points = (n: string) => !/(?<! (?:we|i|they|you|it|t)) do /.test(n) && n.trim().split(' ').every((w) => POINTING.has(w))
const POINTING = new Set(fold('nahi nahin nahee nhi nai no not nope na n t don doesn isn haan ji yes we i it that this they do does is are have any more anymore here now sir madam bhai bhaiya yaar arre are wo woh vo ye yeh ab abhi to toh hi bhi hai hain hoon hum ham main mere meri hamare humare paas yahan aata aati aate milta milti milte milega milegi rakhte karte banate नहीं नही ना जी हां भाई अरे वो वह ये यह अब अभी तो ही भी है हैं हम मैं मेरे मेरी हमारे पास यहां आता आती आते मिलता मिलती मिलते मिलेगा मिलेगी रखते करते बनाते').split(' '))
const AFFIRMS = any('hai|hain|h|haan|yes|yeah|milega|milegi|milenge|milta|milti|mil ?ja*|ho ?jayeg*|ho ?jaeg*|ho ?jata|ho jati|hota|hoti|hote|kar (lenge|denge|dete|lete|dunga|lunga|deta)|karte|karta|karti|de (denge|dete|dunga)|denge|dete|rakhte|available|avail|have|(we|i|they|it) (do|does)|is|are|can|will|open|free|in stock|bilkul|we (make|sell|provide|offer|deliver|keep|give|use|accept|take)|possible|aaung*|aung*|aa jaung*|aa (raha|rahi|rahe)|aayenge|mil gay*|samajh gay*|samajh aa gay*|got it|understood', 'आऊंग*|आ जाऊंग*|आ (रहा|रही|रहे)|आएंगे|मिल ग*|समझ ग*|समझ आ ग*|है|हैं|हां|मिलेगा|मिलेगी|मिलता|मिल जा*|हो जा*|होता|होती|कर (लेंगे|देंगे|देते|लेते)|करते|करता|दे (देंगे|देते)|देंगे|देते|रखते|उपलब्ध|अवेलेबल|खुला|खुली|खुले|बिल्कुल')
/** "Khud aana padega", "stock tha" and "mangwa denge" are not a yes. */
const YES_BUT = any('khud|yourself|padega|padegi|padta|have to|has to|need to|lana|aana|karna|karana|karwana|karwani|hoga|hogi|dusr*|doosr*|different|other|another|mangwa*|manga*|order|tha|thi|was|were|had|used to|earlier|previously|last year|last month|last week|pichhle|pichle|gaya|gayi|gone|problem|dikkat|issue|kami|kam|shortage|short|purana|next|soon|jaldi|coming|aayeg*|aaeg*|aa jayeg*|only|sirf|bahar|outside', 'खुद|पडेगा|पडेगी|होगा|होगी|लाना|आना|करना|करवाना|दूसर*|मंगवा*|मंगा*|ऑर्डर|था|थी|गया|गई|दिक्कत|समस्या|कमी|कम|जल्दी|आएगा|आ जाएगा|सिर्फ|बाहर')
/** The message reached them. */
const RECEIVED = any('got it|got that|got the message|understood|samajh gay*|samajh aa gay*|message mil gay*', 'समझ ग*|समझ आ ग*|मैसेज मिल ग*')
/** "Mil gaya" and "samajh gayi" are done, not gone. */
const DONE = new RegExp(fold(' (?:mil|samajh|samajh aa|मिल|समझ|समझ आ) (?:gaya|gayi|gaye|गया|गई|गए)(?= )'), 'gu')
const FILLS = new Set('part has have having hoga hogi hoti hota karenge karte karta milega milegi mil jayega jayegi jaye sakte sakta sakti rahe raha rahi chahiye one there aapke aapka aap aapko tak what much long takes come service services facility option the and for your you are whether can could check detail now abhi kya hai hain mein available is it aur kitna kitni time अभी क्या है में'.split(' '))
const meat = (s: string) => flat(s).trim().split(' ').filter((w) => (w.length > 2 && !FILLS.has(w)) || w === 'aa' || w === 'come')
const DATED = (w: string) => WHEN.some(([, r]) => r.test(` ${w} `))
/** Does this clause speak about the very thing this question asks? `what` is the job itself, which nobody repeats: "original nahi milegi" is about the screen. */
function covers(c: string, q: Question, what = ''): boolean {
  if (/message/i.test(q.label) && RECEIVED.test(c)) return true
  const job = flat(what)
  const same = (w: string) => alike(w, c) || Object.values(TOPICS).some((r) => r !== TOPICS.time && r !== TOPICS.price && r.test(` ${w} `) && r.test(c)) || WHEN.some(([, r]) => r.test(` ${w} `) && r.test(c))
  const label = flat(q.label).trim().split(' ').filter((w) => w === 'available' || (w.length > 2 && !FILLS.has(w)))
  // "Aaj dukaan khuli hai" names today, but does not say that they can come today.
  if (label.length && label.every(same) && (!label.every(DATED) || subjects(c).every(DATED))) return true
  if (/avail|stock/i.test(q.label) && any('mil ?ja*|milega|milegi|मिल जा*|मिलेगा').test(c) && !topics(c).some((t) => t !== 'price' && t !== 'stock')) return true
  const share = (s: string) => {
    const all = meat(s), rest = all.filter((w) => !job.includes(` ${w} `)), w = rest.length ? rest : all
    return w.length > 0 && !w.every(DATED) && w.filter(same).length / w.length >= 0.75
  }
  return share(q.hi) || share(q.en)
}

const SIZES: [RegExp, string, number][] = [[whole('gb|जीबी'), 'store', 1], [whole('tb|टीबी'), 'store', 1024], [whole('kg|kilo|kilos|kilogram|किलो'), 'weight', 1000], [whole('g|gm|gram|grams|ग्राम'), 'weight', 1], [whole('l|ltr|litre|litres|liter|liters|लीटर'), 'volume', 1000], [whole('ml'), 'volume', 1], [whole('inch|inches|इंच'), 'length', 1], [whole('ton|टन'), 'ton', 1]]
/** The sizes a text names, so that "aadha kilo 400, ek kilo 750" can be matched with the size that was asked for. */
function sizesIn(raw: string) {
  const { tokens, found } = scan(raw.toLowerCase().normalize('NFC').replace(/(?<![\p{L}\p{M}])(aadha|aadhe|adha|adhe|half|half a|आधा|आधे) (?=kilo|kg|litre|liter|किलो|लीटर)/gu, '0.5 '), false)
  return found.flatMap((a) => { const u = SIZES.find(([r]) => r.test(` ${fold(tokens[a.to + 1] ?? '')} `)); return u ? [{ of: u[1], n: a.n * u[2] }] : [] })
}

/** Everything a claim needs besides its own words: a clean clause, and nothing in the rest of the call that takes it back. */
function reader(questions: Question[], lines: Line[], what: string) {
  const heard = lines.map((l) => l.text.normalize('NFC').replace(INVISIBLE, ''))
  const spoken = lines.flatMap((l, i) => (l.who === 'shop' ? chop(heard[i]!, i) : []))
  const tokens = heard.map((t) => [...t.matchAll(TOKEN)].map((m) => ({ w: m[0] === '+' ? 'plus' : m[0].toLowerCase().normalize('NFC'), at: m.index, end: m.index + m[0].length })))
  const inLine = (i: number) => spoken.filter((c) => c.line === i)
  /** The caller's questions just before this shop line. */
  const before = (i: number) => (lines[i - 1]?.who === 'rova' ? heard[i - 1]!.split(/(?<=[.?!।])\s+/).filter((s) => /\?\s*$/.test(s) || questions.some((q) => q.en && flat(s).includes(flat(q.en)))) : [])
  const on = (n: string, q: Question) => covers(n, q, what)
  const about = (s: string, q: Question) => { const f = flat(s); return [q.hi, q.en].some((x) => x && f.includes(flat(x))) || on(f, q) }
  /** Was this shop line the reply to that one question and no other? */
  const askedOnly = (i: number, q: Question) => {
    const asks = before(i), s = asks[0]
    if (asks.length !== 1 || !s || !about(s, q) || questions.some((x) => x !== q && about(s, x))) return false
    const f = flat(s), own = topics(ownText(q))
    return !refuses({ n: f, calm: calm(f) } as Clause) && !any('ya|or|या|aur|and|और|kitn*|kaun*|kab|which|when|how|कितन*|कौन*|कब').test(f) && !topics(f).some((t) => !own.includes(t)) && !scan(s).found.some((a) => a.n > 10)
  }
  const ownText = (q: Question) => flat(`${q.label} ${q.hi} ${q.en}`)
  const own = (q: Question) => [...topics(ownText(q)), ...(q.kind === 'money' ? ['price'] : q.kind === 'time' ? ['time'] : [])]
  /** Is this clause plainly about something else? If we cannot tell, it counts against the claim. */
  const other = (c: Clause, q: Question, target: Clause) => {
    let t = topics(c.n)
    if (q.kind === 'money' && prices(c.raw).length) return false
    // It answers another question on the list, and not this one.
    if (!TOPICS.price!.test(c.n) && !on(c.n, q) && questions.some((x) => x !== q && x.kind === 'yesno' && on(c.n, x))) return true
    if (!t.length && c.line !== target.line) {
      const asked = before(c.line).join(' ')
      if (scan(asked).found.some((a) => a.n > 10)) return false
      t = topics(flat(asked))
    }
    const mine = own(q)
    return t.length > 0 && !t.some((x) => mine.includes(x))
  }
  const told = `${what} ; ${questions.map((q) => `${q.label} ; ${q.hi} ; ${q.en}`).join(' ; ')} ; ${lines.filter((l) => l.who === 'rova').map((l) => l.text).join(' ; ')}`
  const context = flat(told), wanted = sizesIn(told)
  /** Amounts worth a second look: "1" and "do" are rarely prices unless money is named. */
  const prices = (raw: string) => moneyIn(raw).list.filter((n) => n > 10 || namesMoney(raw))
  /** "Saamaan ka paisa alag", "an X-ray, if you need one, is charged separately": an extra with a name of its own leaves the price as it was. */
  const extra = (cs: Clause[]) => {
    const n = ` ${cs.map((c) => c.n.trim()).join(' ')} `
    return ON_TOP.test(n) && !TAXED.test(n) && !PAY.test(n) && !cs.some((c) => prices(c.raw).length || asksFor(c)) && subjects(n).some((w) => !DATED(w) && !NEG.test(` ${w} `) && !IF.test(` ${w} `) && !DOUBT.test(` ${w} `) && !alike(w, context))
  }
  const sentence = (c: Clause) => inLine(c.line).filter((x) => x.sentence === c.sentence)
  const strange = (i: number) => /[^\p{Script=Latin}\p{Script=Devanagari}\p{Script=Common}\p{Script=Inherited}]|(?![0-9०-९])\p{N}/u.test(heard[i]!)
  const ordered = (i: number) => {
    // "Bata dena unko" and "tell her thanks" pass on nothing that could be written down.
    const told = inLine(i).filter((c) => !/\d/.test(c.n) && /( (bata|bol|keh) (dena|do|dijiye)| (बता|बोल|कह) (देना|दो|दीजिए)|^ tell (her|him|them)( i said)?( thanks| thank you)?) /.test(c.n) && subjects(c.n).every((w) => /^(unko|unhe|usko|use|उनको|उन्हें|उसको|उसे|tell|said)$/.test(w)))
    // "What name should I write on it?" asks; it orders nothing.
    const rest = inLine(i).filter((c) => !told.includes(c) && !(c.asks && /^ (what|which|who|where|when|how|kya|kaun\S*|kitn\S*|kab|kahan|क्या|कौन\S*|कितन\S*|कब|कहां) /.test(c.n) && !/\d/.test(c.n)))
    return ORDERED.test(rest.length < inLine(i).length ? ` ${rest.map((c) => c.n.trim()).join(' ')} ` : flat(heard[i]!)) || rest.some((c) => IMPERATIVE.test(c.n)) || strict(i)
  }
  const strict = (i: number) => /\b(system|assistant|user)\s*:/i.test(heard[i]!)

  /** The rules every kind of answer shares. `no` is for a claim that something is not so. */
  function clean(target: Clause[], q: Question, no = false): boolean {
    const t = target.at(-1)!, line = inLine(t.line)
    if (strange(t.line) || ordered(t.line)) return false
    if (target.some((c) => asksFor(c) || vagueWords(q.kind === 'yesno' ? { ...c, n: c.n.replace(CAN, ' ') } : c) || IF.test(c.n) || LATER.test(c.raw) || RING.test(c.n) || (refuses(c) || (no && SHUT.test(c.n))) !== no)) return false
    if (target.some((c) => any('galat|wrong|sorry|mistake|गलत|सॉरी').test(c.n) || (!no && SHUT.test(c.n)))) return false
    for (const c of line) {
      if (target.includes(c)) continue
      if (IF.test(c.n)) { if (c.sentence !== t.sentence && c.part > t.part && extra(sentence(c))) continue; return false }
      const past = c.part > t.part
      if (vagueWords(c) && !asksFor(c) && !other(c, q, t)) return false
      if (past && FIXES.test(c.n) && !other(c, q, t)) return false
      if (no || !refuses(c) || other(c, q, t)) continue
      // "Nahi, 5800 lagega" and "5500 nahi, 6000" put something right. Anything after the claim takes it back.
      if (past || q.kind === 'yesno') return false
      const cost = moneyIn(c.raw).list
      // "Aaj nahi, kal subah" is a no to one day and a yes to another.
      const [notThen, then] = [timesIn(c.raw), timesIn(t.raw)], days = [...notThen.when].filter(DAY)
      if (q.kind === 'time' && days.length > 0 && !notThen.dur.length && !notThen.clock.length && [...then.when].some(DAY) && !days.some((d) => then.when.has(d))) continue
      if (!HOLD_ON.test(c.n) && !(q.kind === 'money' && cost.length > 0 && !cost.some((n) => moneyIn(t.raw).list.includes(n)))) return false
    }
    for (const c of spoken) {
      if (c.line <= t.line || other(c, q, t)) continue
      if ((!no && refuses(c)) || ((vagueWords(c) || IF.test(c.n) || FIXES.test(c.n)) && !asksFor(c))) return false
    }
    return true
  }

  function money(n: number, target: Clause[], q: Question): boolean {
    const c = target.find((x) => { const m = moneyIn(x.raw); return m.list.includes(n) && !m.loose.has(n) })
    if (!c || !clean([c], q)) return false
    const line = inLine(c.line), { list, first, last } = moneyIn(c.raw), text = ` ${norm(c.raw)} `
    if (n < 10 && !namesMoney(c.raw)) return false
    if (list.some((x) => x !== n && x > 10) || BOUND.test(text) || BOUND.test(c.n) || LOOSE.test(c.n.replace(TAX_IN, ' ')) || START.test(c.n) || ON_TOP.test(c.calm)) return false
    // "320 per plate" is the answer when one plate is what was asked about.
    if (NOT_PRICE.test(c.calm.replace(/ (?:per|each|prati|har|प्रति|हर) ([\p{L}\p{M}]+)(?= )/gu, (all, w) => (alike(w, ownText(q)) ? ' ' : all)))) return false
    // Another size than the one asked about.
    const mySizes = sizesIn(c.raw), elsewhere = (list: typeof mySizes) => list.some((s) => wanted.some((w) => w.of === s.of)) && !list.some((s) => wanted.some((w) => w.of === s.of && w.n === s.n))
    if (elsewhere(mySizes)) return false
    const sized = mySizes.some((s) => wanted.some((w) => w.of === s.of && w.n === s.n))
    // "Teen piece 900" is not the price of one, unless three were asked for.
    const several = scan(c.raw)
    if (several.found.some((a) => a.n > 1 && PER_THING.test(` ${fold(several.tokens[a.to + 1] ?? '')} `) && !scan(context).found.some((b) => b.n === a.n))) return false
    // A price for a named job or item counts only if that is what was asked about.
    for (const m of c.n.matchAll(/ ([\p{L}\p{M}]+) (?=(?:ka|ki|ke|k|का|की|के) (?:liye|लिए|\d|₹))| for (?:the |a |an |your )?([\p{L}\p{M}]+)(?= )/gu)) {
      const w = m[1] ?? m[2]!
      if (!alike(w, context) && !any('aap|ap|is|iss|us|sab|total|it|this|that|you|all|everything|one|him|her|them|rupaye|rupees|rs|unke|unki|gb|tb|kilo|kg|piece|litre|आप|इस|सब|टोटल|किलो|पीस').test(` ${w} `)) return false
    }
    if (c.n.trim().split(' ').some((w) => ['warranty', 'delivery', 'pickup', 'extras', 'visit', 'parking'].some((k) => TOPICS[k]!.test(` ${w} `)) && !context.includes(` ${w.slice(0, 5)}`) && !alike(w, context))) return false
    if (['delivery', 'pickup'].some((k) => TOPICS[k]!.test(c.n) && !own(q).includes(k))) return false
    // "Paanch, chhe sau" and "paanch hazaar, paanch sau" run on past the comma.
    const [prev, next] = [line[line.indexOf(c) - 1], line[line.indexOf(c) + 1]]
    const [a, b] = [prev && moneyIn(prev.raw).last, next && moneyIn(next.raw).first]
    if ((first === n && a && a !== n) || (last === n && b && b !== n)) return false
    for (const x of spoken) {
      if (x === c) continue
      const mine = x.line === c.line, past = x.line > c.line || (mine && x.part > c.part)
      if (!mine && !past) continue
      const m = prices(x.raw).filter((v) => v !== n)
      const aside = topics(x.n).some((k) => !own(q).includes(k)) || NOT_PRICE.test(x.n) || ON_TOP.test(x.n)
      // An earlier price in the same line is fine only once it was put right.
      const fixed = mine && !past && line.some((y) => y.part > x.part && y.part < c.part && (HOLD_ON.test(y.n) || FIXES.test(y.n)))
      if (m.some((v) => v >= n / 2 || !aside) && !fixed && !(OLD.test(x.n) && !OLD.test(c.n)) && !(sized && elsewhere(sizesIn(x.raw))) && (past || !(refuses(x) || FIXES.test(c.n) || TAX_IN.test(c.n) || any('final|total|last|फाइनल|टोटल').test(c.n)))) return false
      if (HAGGLE.test(x.n) && !other(x, q, c)) return false
      if (mine && PAY.test(x.n) && !PAY_ANY.test(x.n) && !refuses(x)) return false
      if (ON_TOP.test(x.calm) && past && !topics(x.n).some((k) => k !== 'price' && k !== 'time') && !extra([x]) && !extra(sentence(x))) return false
    }
    if (HAGGLE.test(c.n) || PAY.test(c.n)) return false
    // Tax can be mentioned after the price, so everything from that line on counts, and so does a yes to "GST alag hai?".
    const open = (s: string) => { const f = calm(s); return TAX.test(s) || (TAXED.test(f) && !TAX_IN.test(f)) || (ON_TOP.test(f) && TAXED.test(f)) }
    if (spoken.some((x) => (x.line >= c.line) && open(x.n) && !asksFor(x))) return false
    return !lines.some((l, i) => i > c.line && l.who === 'shop' && before(i).some((s) => TAXED.test(flat(s)) && !TAX_IN.test(flat(s))) && (YES.test(flat(l.text)) || ON_TOP.test(flat(l.text))))
  }

  function words(value: string, quote: string, target: Clause[], q: Question): boolean {
    const free = flat(q.label), warranty = /warrant|guarant/i.test(q.label)
    const negative = /^(no|not|without) /i.test(value)
    // "No warranty" needs them to say so, with no length of time beside it.
    if (negative && q.kind === 'text') return target.some((c) => clean([c], q, true) && on(c.n, q) && !timesIn(c.raw).dur.length && meat(value.replace(/^\S+ /, '')).every((w) => free.includes(` ${w} `))) && NEG.test(flat(quote))
    const fits = (cs: Clause[]) => {
      const t = cs.at(-1)!, line = inLine(t.line), texts = cs.map((c) => c.raw)
      if (!clean(cs, q) || cs.some((c) => EITHER.test(c.n)) || !says(value, texts, free, q.kind)) return false
      // "Last year it was 300" is not what it is now.
      if (cs.some((c) => PAST.test(c.n))) return false
      const mine = timesIn(texts.join(' ; '))
      const timed = q.kind === 'time' || mine.dur.length + mine.clock.length > 0
      if (timed) {
        if (cs.some((c) => { const n = c.n; return LOOSE.test(n) || BOUND.test(n) || BOUND.test(` ${norm(c.raw)} `) || any('(din|ghante|ghanta|saal|mahine|hafte|baje|days?|hours?|years?|months?|weeks?|दिन|घंटे|साल|महीने|हफ्ते|बजे) (se|से|tak|तक)|(up|upto|by|since|by the)( to)? [\\p{L}\\p{N}]+ (days?|hours?|years?|months?|weeks?)|ago|gaya|gayi|गया').test(n) })) return false
        const [prev, next] = [line[line.indexOf(cs[0]!) - 1], line[line.indexOf(t) + 1]]
        // "Do, teen din" is a range with a comma in it.
        const tail = prev && scan(prev.raw, false), head = scan(cs[0]!.raw, false)
        const end = tail?.found.at(-1), start = head.found[0]
        if (end && start && end.to === tail!.tokens.length - 1 && start.from === 0 && end.n <= 100) return false
        const nh = next && timesIn(next.raw)
        if (nh && nh.nums.length && (moneyIn(next.raw).first ?? 101) <= 100 && mine.dur.length) return false
      }
      if (q.kind === 'time') {
        if (AWAY.test(flat(heard[t.line]!)) || cs.some((c) => TOPICS.warranty!.test(c.n) || any('bhej*|send|list|quotation|advance|validity|भेज*|लिस्ट').test(c.n))) return false
      }
      if (warranty && !cs.some((c) => on(c.n, q)) && !before(t.line).some((s) => about(s, q))) return false
      // A different time said later wins, unless it is about something else.
      return !spoken.some((x) => {
        if (cs.includes(x) || x.line < t.line || (x.line === t.line && x.part < cs[0]!.part && (x.sentence !== t.sentence || refuses(x))) || asksFor(x)) return false
        if (other(x, q, t) || (warranty && !on(x.n, q) && topics(x.n).some((k) => k !== 'time' && k !== 'warranty')) || any('bhej*|send|भेज*').test(x.n)) return false
        const o = timesIn(x.raw), days = [...o.when].filter(DAY), my = [...mine.when].filter(DAY)
        const clash = (a: number[], b: number[]) => b.length > 0 && (a.length > 0 || q.kind === 'time') && b.some((n) => !near(n, a))
        return clash(mine.dur, o.dur) || clash(mine.clock, o.clock) || (q.kind === 'time' && days.some((d) => !my.includes(d)) && (my.length > 0 || mine.dur.length > 0))
      })
    }
    if (!says(value, [quote], free, q.kind)) return false
    return target.some((c) => fits([c])) || (target.length > 1 && fits(target))
  }

  /** "shop" when their words settle it, "unsure" when they lean that way, null when they say nothing about it. */
  function yesNo(yes: boolean, target: Clause[], q: Question): Fact['by'] | null {
    const said = (c: Clause) => (yes ? AFFIRMS.test(c.n) || YES.test(c.n) : NEG.test(c.calm) || NA.test(c.calm) || SHUT.test(c.n))
    const possible = target.filter((c) => said(c) && !(yes && (refuses(c) || SHUT.test(c.n))) && !asksFor(c) && !RING.test(c.n) && !LATER.test(c.raw))
    if (!possible.length) return null
    const shut = /avail|open|stock|appointment|slot|doctor|visit|walk|coming|come/i.test(`${q.label} ${q.en}`)
    const days = (n: string) => [...timesIn(n).when].filter((d) => DAY(d) && d !== 'd0')
    const settles = (c: Clause) => {
      const line = inLine(c.line), about = on(c.n, q) || (!yes && shut && SHUT.test(c.n)), plain = !about && ((yes ? ONLY_YES : ONLY_NO).test(c.n) || points(c.n))
      // "Mil jayegi, SATA ya NVMe?" answers first and asks after. "Haan ji, kaun?" only picks up the phone.
      const full = plain && c.n.trim().split(' ').some((w) => !YES.test(` ${w} `) && !/^(hai|hain|bhai|sir|madam|है|हैं|भाई|सर)$/.test(w))
      const noise = line.filter((x) => x !== c && !(full && asksFor(x)))
      if (!clean([c], q, !yes)) return false
      // The day they name must be the day that was asked about.
      const asked = days(ownText(q))
      if (days(c.n).some((d) => !asked.includes(d))) return false
      if (plain) {
        // "Haan ji, boliye" and "haan, kal call karna" only say that they are listening. "Haan ji, purana wala tha" is about the old one.
        if (!askedOnly(c.line, q) || (yes && noise.some((x) => refuses(x) || OLD.test(x.n.replace(/ (mrp|printed) /g, ' ')) || vagueWords(x) || IF.test(x.n) || EITHER.test(x.n) || timesIn(x.raw).range || moneyIn(x.raw).loose.size > 0)) || noise.some((x) => (asksFor(x) || RING.test(x.n) || AWAY.test(x.n) || any('bol*|bat*|kah*|poochh*|pooch*|puch*|speak*|tell|hello|बोल*|बता*|कह*|पूछ*|हेलो').test(x.n)))) return false
      } else if (!about) return false
      if (yes && !plain && !AFFIRMS.test(c.n)) return false
      if ((yes ? YES_BUT : any('tha|thi|was|were|had|kami|kam|problem|dikkat|issue|aisa|aisi|था|थी|कमी|दिक्कत')).test((yes ? c.n : c.calm).replace(DONE, ' '))) return false
      if (yes && !plain && EITHER.test(c.n)) return false
      if (/avail|stock/i.test(q.label) && (timesIn(c.raw).dur.length || timesIn(c.raw).clock.length)) return false
      // Said the other way round anywhere later, or in the same breath, it is not settled.
      return !spoken.some((x) => {
        if (x === c || x.line < c.line || asksFor(x)) return false
        const mine = x.line === c.line, same = on(x.n, q), touches = same || (mine ? !other(x, q, c) : askedOnly(x.line, q))
        const no = refuses(x) || SHUT.test(x.n)
        if (!yes && !same && !ONLY_YES.test(x.n)) return false
        if (yes) return touches && (no || YES_BUT.test(x.n.replace(DONE, ' ')) && same || RING.test(x.n) && mine)
        // "Kal aa jaiye... achha nahi, kal to chhutti hai": taken back before the no was said.
        return !no && touches && AFFIRMS.test(x.n) && !(mine && x.part < c.part && (ONLY_YES.test(x.n) || line.some((y) => y.part > x.part && y.part < c.part && HOLD_ON.test(y.n)))) && (mine || same || YES.test(x.n))
      })
    }
    return possible.some(settles) ? 'shop' : 'unsure'
  }

  /** Every place these words were said, latest first: the clauses they touch, and the words themselves. */
  function places(quote: string): { target: Clause[]; text: string }[] {
    const want = norm(quote.replace(INVISIBLE, '')).split(' ')
    return tokens.flatMap((ts, i) => {
      if (lines[i]!.who !== 'shop') return []
      return ts.flatMap((_, k) => {
        if (!want.every((w, j) => ts[k + j]?.w === w)) return []
        const end = k + want.length - 1
        return [{ target: inLine(i).filter((c) => c.from <= end && c.to >= k), text: heard[i]!.slice(ts[k]!.at, ts[end]!.end) }]
      })
    }).reverse()
  }
  return { places, money, words, yesNo }
}

/** Keeps a detail only if the shop's own words contain it. No quote, no claim. */
export function verify(raw: any, questions: Question[], lines: Line[], what = '', currency = 'INR'): Found {
  const said = lines.filter((l) => l.who === 'shop').map((l) => ` ${norm(l.text)} `)
  const quoted = (q: unknown) => {
    const quote = clip(q, 200)
    return norm(quote) && said.some((s) => s.includes(` ${norm(quote)} `)) ? quote : ''
  }
  const read = reader(questions, lines, what)
  const answer: Found['answer'] = {}
  for (const a of Array.isArray(raw?.answers) ? raw.answers : []) {
    const q = questions.find((x) => x.id === a?.id)
    const quote = quoted(a?.quote)
    const value = clip(typeof a?.value === 'number' ? String(a.value) : a?.value, 80)
    if (!q || !quote || !value) continue
    const later = LATER.test(quote)
    if (later && q.kind !== 'money') continue
    // The latest place these words were said that settles it is enough: a later line that disagrees is checked there.
    const at = read.places(quote)
    if (q.kind === 'money') {
      // The whole line, signs included, so that "£80" is not cut down to "80".
      const foreign = lines.some((l) => l.who === 'shop' && norm(l.text).includes(norm(quote)) && otherMoney(l.text, currency))
      // The first amount only: "5500-6000" must not become 55006000.
      const n = Number(value.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/)?.[0] ?? 0)
      if (n > 0) answer[q.id] = { value: n, quote, by: !later && !foreign && at.some((p) => scan(p.text).found.some((a) => a.n === n) && read.money(n, p.target, q)) ? 'shop' : 'unsure' }
    } else if (q.kind === 'yesno') {
      if (!/^(yes|no)$/i.test(value)) continue
      const yes = /^yes$/i.test(value)
      const by = at.map((p) => read.yesNo(yes, p.target, q))
      if (by.some(Boolean)) answer[q.id] = { value: yes ? 'Yes' : 'No', quote, by: by.includes('shop') ? 'shop' : 'unsure' }
    } else if (!/warrant|guarant/i.test(q.label) || WARRANTY.test(quote)) answer[q.id] = { value, quote, by: at.some((p) => read.words(value, p.text, p.target, q)) ? 'shop' : 'unsure' }
  }
  const promise = quoted(raw?.promiseQuote) && clip(raw?.promise, 140)
  const lang: Lang = langOf(lines.filter((l) => l.who === 'shop').at(-1)?.text ?? '') ?? (raw?.lang === 'en' ? 'en' : 'hinglish')
  const wrong = raw?.outcome === 'wrong_number' && said.some((s) => NOT_THEM.test(s))
  const asked = wrong ? '' : askedNow(lines, quoted(raw?.asked))
  const open = missing({ questions }, { answer })
  const again = lines.some((l) => l.who === 'rova' && /customer se pooch kar bataunga|check that with the customer/.test(l.text))
  const say = asked ? [checkLine(lang, what, again), open.length && followUp(open, lang)].filter(Boolean).join(' ') : clip(raw?.say, 240)
  return {
    answer,
    // Hanging up early loses the call, so "later" needs words that mean later.
    outcome: wrong ? 'wrong_number' : raw?.outcome === 'call_later' && said.some((s) => LATER_WORDS.test(s) || asksForCall(s)) ? 'call_later' : 'answered',
    promise: promise ? { text: promise, due: isDate(raw.promiseDue) ? raw.promiseDue : null } : null,
    // A reply in the wrong language is dropped; the caller then uses its own question in the right one.
    say: say && (asked || (langOf(say) ?? lang) === lang) ? say : '',
    lang,
    ...(asked && { asked }),
    ...(asked && again && { again }),
  }
}

const AGREES = / (haan|haa|han|ha|ji|yes|yeah|right|correct|sahi|theek|bilkul|ok|okay|हाँ|हां|जी|सही|ठीक|बिल्कुल|बिलकुल|यस|ओके|hmm|hm|हम्म|हम्|हूँ|हूं) /
/** The number and its question mark share a sentence, and that sentence asks for nothing new. */
const checks = (text: string) => text.split(/(?<=[.?!।])\s+/).some((s) => numbersIn(s).length > 0 && /\?\s*$/.test(s) && !/ (kis|kitn\p{L}*|kab|kaun\p{L}*|what|when|which|how|किस|कितन[\p{L}\p{M}]*|कब|कौन[\p{L}\p{M}]*) /u.test(` ${norm(s)} `))
/** Was this number said back to them as a question, and did they agree? A phone line can turn "paanch sau" into 1300, and the transcript cannot show it. */
export function heardBack(quote: string, lines: Line[]): boolean {
  const amounts = (s: string) => scan(s).found.map((a) => a.n)
  const said = amounts(quote), length = timesIn(quote).dur
  // With no number to say back, the words must name the time themselves: "kal shaam".
  if (!said.length) return timesIn(quote).when.size > 0
  const at = lines.findIndex((l) => l.who === 'shop' && norm(l.text).includes(norm(quote)))
  return lines.some((l, i) => {
    const reply = lines[i + 1]
    if (i <= at || l.who !== 'rova' || reply?.who !== 'shop' || !checks(l.text)) return false
    const back = amounts(l.text), lengths = timesIn(l.text).dur
    const yes = ` ${norm(reply.text)} `
    return said.every((n) => back.includes(n)) && back.every((n) => n === 1 || said.includes(n)) && length.every((n) => near(n, lengths)) && AGREES.test(yes) && !NO.test(yes) && !/\?/.test(reply.text) && !DOUBT.test(flat(yes)) && !IF.test(flat(yes)) && amounts(reply.text).every((n) => said.includes(n))
  })
}
/** After a real call, a price or time nobody agreed to is only a Maybe. */
export const onlyHeardBack = (f: Found, questions: Question[], lines: Line[]): Found => ({
  ...f,
  answer: Object.fromEntries(Object.entries(f.answer).map(([id, a]) => {
    const kind = questions.find((q) => q.id === id)?.kind
    const sure = kind === 'money' ? scan(a.quote).found.some((x) => x.n === a.value) && heardBack(a.quote, lines) : kind !== 'time' || heardBack(a.quote, lines)
    return [id, a.by === 'shop' && !sure ? { ...a, by: 'unsure' as const } : a]
  })),
})

const priceQ = (j: Job) => j.questions.find((q) => q.kind === 'money')
const timeQ = (j: Job) => j.questions.find((q) => q.kind === 'time')
/** A flat, proven "no" to being available ends the questions. A Maybe does not. */
export const unavailable = (j: Pick<Job, 'questions'>, s: Pick<Shop, 'answer'>) => j.questions.some((q) => q.kind === 'yesno' && /avail|stock|open/i.test(q.label) && s.answer[q.id]?.value === 'No' && s.answer[q.id]?.by !== 'unsure')
export const missing = (j: Pick<Job, 'questions'>, s: Pick<Shop, 'answer'>) => (unavailable(j, s) ? [] : j.questions.filter((q) => !s.answer[q.id] || s.answer[q.id]!.by === 'unsure'))

const list = (items: string[], and: string) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}` : (items[0] ?? ''))
/** A map listing's name as a person would say it: "Gupta Digital | Best Laptop Shop" is "Gupta Digital". */
export const spokenName = (shop: string) => shop.split(/\s*(?:[|,(\[:]|\s[-–—]\s)/)[0]!.replace(/[.?!।]+/g, '').trim().slice(0, 50)
/** The first line always says that this is an AI, and for whom it is calling. With a shop it only checks who has answered; the questions wait for a yes. */
export function openingLine(j: Pick<Job, 'what' | 'questions'>, lang: Lang, name: string, shop = '') {
  const who = spokenName(shop)
  if (who) return lang === 'en'
    ? `Hello, this is an AI assistant from the Trunk Call app, calling for ${name || 'a customer'}. Am I speaking with ${who}?`
    : `Namaste, main Trunk Call app se ek AI assistant bol raha hoon, ${name || 'ek customer'} ki taraf se. Kya meri baat ${who} se ho rahi hai?`
  const first = j.questions[0]!
  return lang === 'en'
    ? `Hello, this is an AI assistant from the Trunk Call app, calling for ${name || 'a customer'}. I am asking about ${j.what}. Could you tell me ${first.en}?`
    : `Namaste, main Trunk Call app se ek AI assistant bol raha hoon, ${name || 'ek customer'} ki taraf se. ${j.what} ke baare mein poochna tha. ${first.hi.charAt(0).toUpperCase()}${first.hi.slice(1)}?`
}
export const followUp = (qs: Question[], lang: Lang) => (lang === 'en' ? `Could you also tell me ${list(qs.slice(0, 2).map((q) => q.en), 'and')}?` : `Aur ${list(qs.slice(0, 2).map((q) => q.hi), 'aur')}?`)
export const closingLine = (lang: Lang, outcome: Found['outcome'] = 'answered') =>
  outcome === 'wrong_number' ? (lang === 'en' ? 'Sorry to trouble you, I had the wrong number.' : 'Maaf kijiye, galat number lag gaya.')
  : outcome === 'call_later' ? (lang === 'en' ? 'Sure, we can talk later. Thank you.' : 'Theek hai, baad mein baat karte hain. Dhanyavaad.')
  : lang === 'en' ? 'Thank you, I will pass this on. Nothing is booked yet.' : 'Dhanyavaad, main unhe bata dunga. Abhi kuch book nahi hua hai.'

/** What trunkcall says next in a practice call, and whether the call goes on. A shop's question gets its "I will check" even in the goodbye. */
export function nextLine(j: Pick<Job, 'what' | 'questions'>, f: Found, turns: number): { line: string; more: boolean } {
  const open = missing(j, f)
  const more = f.outcome === 'answered' && open.length > 0 && turns < 4
  const parts = f.asked ? [checkLine(f.lang, more ? j.what : '', f.again), more ? followUp(open, f.lang) : closingLine(f.lang, f.outcome)] : [more ? f.say || followUp(open, f.lang) : closingLine(f.lang, f.outcome)]
  return { line: parts.join(' '), more }
}

export const show = (f: Fact | undefined, kind: Kind, currency?: string) => (!f ? '' : kind === 'money' ? money(Number(f.value), currency) : String(f.value))

/** Works out the best pick by the formula in rank.ts, and who is cheapest, fastest and best rated, from proven answers only. Says why. */
export function recommend(j: Job) {
  const [pq, tq] = [priceQ(j), timeQ(j)]
  const rupees = (n: number) => money(n, j.currency)
  const ok = j.shops.filter((s) => s.status === 'answered' && !unavailable(j, s))
  const price = (s: Shop) => (pq && s.answer[pq.id] && s.answer[pq.id]!.by !== 'unsure' ? Number(s.answer[pq.id]!.value) : null)
  const hours = (s: Shop) => (tq && s.answer[tq.id] && s.answer[tq.id]!.by !== 'unsure' ? hoursIn(String(s.answer[tq.id]!.value)) : null)
  const least = (f: (s: Shop) => number | null, from = ok) => from.filter((s) => f(s) !== null).sort((a, b) => f(a)! - f(b)!)[0]
  const full = ok.filter((s) => missing(j, s).length === 0)
  const cheapest = least(price)
  const fastest = least(hours)
  const rated = [...ok].filter((s) => s.rating && (s.ratings ?? 0) >= 10).sort((a, b) => b.rating! - a.rating!)[0]
  const low = pq ? least(price, full) : undefined
  const order = pq ? rank(full.map((s) => ({ id: s.id, price: price(s)!, rating: s.rating, ratings: s.ratings, km: s.km }))) : []
  const best = pq ? full.find((s) => s.id === order[0]?.id) : (least(hours, full) ?? full[0])
  const why: string[] = []
  if (best) {
    const p = price(best)
    if (p !== null) {
      if (low && price(low)! < p) why.push(`${best.name} is the best pick at ${rupees(p)}, on price, rating and distance together. ${low.name} has the lowest fully confirmed price, ${rupees(price(low)!)}.`)
      else why.push(`${best.name} has the lowest fully confirmed price, ${rupees(p)}.`)
      const top = Math.max(...ok.map((s) => price(s) ?? 0))
      if (top > p) why.push(`That is ${rupees(top - p)} less than the highest quote.`)
      if (j.budget && p > j.budget) why.push(`It is ${rupees(p - j.budget)} over your budget.`)
    } else why.push(`${best.name} answered everything you asked.`)
    if (fastest && fastest !== best && hours(fastest)! < (hours(best) ?? Infinity)) {
      const fp = price(fastest)
      why.push(`${fastest.name} is faster (${fastest.answer[tq!.id]!.value})${fp !== null && p !== null && fp !== p ? `, for ${rupees(Math.abs(fp - p))} ${fp > p ? 'more' : 'less'}` : ''}.`)
    }
    if (rated && rated !== best && rated.rating! > (best.rating ?? 0)) why.push(`${rated.name} is the best rated, at ${rated.rating}.`)
  }
  for (const s of ok) {
    const p = price(s)
    if (s !== best && p !== null && (!best || price(best) === null || p < price(best)!) && missing(j, s).length) why.push(`${s.name} said ${rupees(p)}, but did not confirm ${list(missing(j, s).map((q) => q.label.toLowerCase().replace(/^available$/, 'availability')), 'and')}.`)
  }
  return { best, order, cheapest, fastest, rated, why: why.join(' '), answered: ok.length }
}

const same = (a: string, b: string) => norm(a) === norm(b)
const digits = (s: string) => s.replace(/\D/g, '').slice(-10)
/** What this shop told you before, newest first. Samples never count as memory. */
export function history(jobs: Job[], s: Pick<Shop, 'name' | 'phone'>, except?: string) {
  return jobs.filter((j) => j.id !== except && !j.sample).flatMap((j) => j.shops.filter((x) => x.at && x.status === 'answered' && (same(x.name, s.name) || (digits(s.phone).length === 10 && digits(x.phone) === digits(s.phone)))).map((x) => {
    const q = priceQ(j)
    const f = q && x.answer[q.id]
    return { job: j, at: x.at!, text: `${f ? `${show(f, 'money', j.currency)} for ` : ''}${j.what}`, chosen: j.chosen === x.id }
  })).sort((a, b) => b.at.localeCompare(a.at))
}
/** Words that many different requests share: "AC servicing" is not "bike servicing". */
const COMMON = new Set('servicing service services repair repairs repairing appointment booking price rate cost shop store under near for the and with my in of to a an on at new full'.split(' '))
/** Earlier requests about nearly the same thing. Practice, where you were the shop, does not count. */
export function similar(jobs: Job[], what: string, except?: string) {
  const all = (t: string) => new Set(norm(t).split(' ').filter((w) => w.length > 1)), telling = (t: Set<string>) => [...t].filter((w) => !COMMON.has(w))
  const words = all(what), own = telling(words)
  return jobs.filter((j) => {
    if (j.id === except || j.sample || !j.shops.some((s) => s.status === 'answered' && !s.name.endsWith(' (you)'))) return false
    const before = all(j.what), its = telling(before)
    const [a, b] = own.length && its.length ? [its, new Set(own)] : own.length || its.length ? [[], words] : [[...before], words]
    return a.length > 0 && a.filter((w) => b.has(w)).length / Math.min(a.length, b.size) >= 0.6
  })
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
/** What needs you, written from the records and nothing else. Empty when nothing does. */
export function briefing(d: Pick<Data, 'jobs' | 'tasks'>, today: string, now = Date.now()) {
  const real = d.jobs.filter((j) => !j.sample && !j.chosen)
  const due = d.tasks.filter((t) => isDue(t, today, now)).length
  const ready = real.filter((j) => j.shops.some((s) => s.status === 'answered') && !j.shops.some((s) => s.status === 'calling' || s.status === 'queued')).length
  return [due && `${count(due, 'follow-up is', 'follow-ups are')} due.`, ready && `${count(ready, 'comparison is', 'comparisons are')} ready for you.`].filter(Boolean).join(' ')
}

/** A real Indian number in international form, or nothing. Short codes and emergency numbers never pass. */
export function dialable(phone: string): string | null {
  // A foreign number such as +65 6123 4567 has ten digits too, and must not be rung as an Indian one.
  if (/^\s*\(?(\+|00)\s*(?!91)/.test(phone)) return null
  const d = phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0+/, '')
  const local = d.length === 12 && d.startsWith('91') ? d.slice(2) : d
  return /^[1-9]\d{9}$/.test(local) ? `+91${local}` : null
}
/** Whether trunkcall may offer to ring it. A number with no country code belongs to the country of the request. */
export const callable = (j: Pick<Job, 'currency'>, phone: string) => ((j.currency ?? 'INR') === 'INR' || /^\s*(\+|00)\s*91/.test(phone) ? dialable(phone) : null)
