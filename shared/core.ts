/** trunkcall's rules. The model reads the conversation; this code decides what is believed and what happens next. */
export type Kind = 'money' | 'time' | 'yesno' | 'text'
export type Lang = 'hinglish' | 'en'
/** One thing to find out. `hi` and `en` are how trunkcall says it out loud. */
export interface Question { id: string; label: string; kind: Kind; hi: string; en: string }
export interface Line { who: 'rova' | 'shop'; text: string }
/** "unsure" means the model heard it, but the shop's words do not prove it. */
export interface Fact { value: string | number; quote: string; by: 'shop' | 'you' | 'unsure' }
export type Status = 'new' | 'queued' | 'calling' | 'answered' | 'no_answer' | 'call_later' | 'wrong_number' | 'failed'
export interface Shop {
  id: string; name: string; phone: string; picked: boolean; status: Status; lines: Line[]; answer: Record<string, Fact>
  km?: number; rating?: number; ratings?: number; address?: string; map?: string
  at?: string; seconds?: number; mode?: 'live' | 'practice' | 'you' | 'sample'; callId?: string; note?: string
}
export interface Job { id: string; what: string; search: string; place: string; budget: number | null; count: number; questions: Question[]; shops: Shop[]; createdAt: string; source?: 'google' | 'tomtom' | 'osm'; chosen?: string; sample?: boolean }
export interface Task { id: string; title: string; who: string; due: string | null; done: boolean; from?: string; shop?: string
  /** A call the shop asked for later. `at` is India time, such as 2026-12-24T17:00:00+05:30, when they named one. */
  again?: boolean; at?: string }
export interface Memory { id: string; text: string; at: string }
export interface Settings { mode: 'dark' | 'light'; name: string; lang: Lang; voice: 'device' | 'sarvam' | 'off'; place: string; keepTranscripts: boolean; notify: boolean; code: string }
export interface Data { jobs: Job[]; tasks: Task[]; memories: Memory[]; log: { at: string; text: string }[]; settings: Settings }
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

const BUSY = /(baad me|later|busy|call ?back|phir se|dobara|thodi der|ghant[ae]|minute|kal |shaam|subah|parso|tomorrow|evening|morning|customer|grahak|time nahi|abhi nahi|driving|बाद में|थोड़ी देर|घंटे|मिनट|कल |शाम|सुबह|ग्राहक|दोबारा|फिर से|व्यस्त|बिज़ी)/i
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

/** Every amount a person could mean: 5,500 · 5.5k · paanch hazaar paanch sau · saadhe paanch hazaar. */
export function numbersIn(text: string): number[] {
  const tokens = text.toLowerCase().normalize('NFC').replace(/(\d),(?=\d)/g, '$1').replace(/(\d)([a-z])/g, '$1 $2').match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? []
  const found: number[] = []
  let total = 0, part: number | null = null, shift: ((n: number) => number) | undefined, open = false
  const flush = () => {
    if (open && total + (part ?? 0) > 0) found.push(Math.round(total + (part ?? 0)))
    total = 0; part = null; shift = undefined; open = false
  }
  for (const raw of tokens) {
    const w = raw.normalize('NFC')
    const digits = /^\d/.test(w) ? Number(w) : undefined
    const n = digits ?? VALUE.get(w) ?? FIXED[w]
    const times = TIMES.get(w)
    if (HALF[w]) {
      if (part !== null) flush()
      shift = HALF[w]
    } else if (n !== undefined) {
      // "twenty five" adds up; "5500 6000" are two amounts.
      if (part !== null && digits === undefined && part >= 20 && part < 100 && part % 10 === 0 && n < 10) part += n
      else {
        if (part !== null) flush()
        part = shift ? shift(n) : n
        shift = undefined
      }
      open = true
    } else if (times) {
      total += (part ?? (shift ? shift(1) : 1)) * times
      part = null; shift = undefined; open = true
    } else flush()
  }
  flush()
  return found
}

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

const IST = 5.5 * 3600_000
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
function timeIn(clause: string, base: number): number | null {
  const t = ` ${clause.toLowerCase().normalize('NFC').replace(/(\d)[:.](?=\d\d(?!\d))/g, '$1:').replace(/([ap])\.m\b\.?/g, '$1m').replace(/(\d)(?=[a-z])/g, '$1 ').replace(/[^\p{L}\p{M}\p{N}:]+/gu, ' ').trim()} `
  const HOUR = 'ghante|ghanta|ghanton|hours?|hrs?|घंटे|घंटा|घण्टे|घण्टा', MIN = 'minutes?|mins?|minat|मिनट'
  if (/ (aadhe|aadha|adhe|adha|आधे|आधा) (ghante|ghanta|घंटे|घंटा|घण्टे|घण्टा) | half an hour /.test(t)) return base + 30 * 60_000
  const hours = countBefore(t, HOUR) ?? (new RegExp(` (an hour|ghante bhar|${HOUR.replace('|hours?|hrs?', '')}) `).test(t) ? 1 : null)
  if (hours !== null) return base + hours * 3600_000
  const mins = countBefore(t, MIN)
  if (mins !== null) return base + mins * 60_000
  if (/ (thodi der|thori der|a little while|थोड़ी देर|थोड़ी देर) /.test(t)) return base + 30 * 60_000

  // From here on, "local" pretends India time is UTC, so its hours read as the clock on the shop's wall.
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
  const bare = t.match(/ (?:at|after|around|by) (\d{1,2}) /)
  let hour = clock ? Number(clock[1]) + Number(clock[2]) / 60 : countBefore(t, "baje|bje|o clock|am|pm|बजे") ?? (bare ? Number(bare[1]) : null)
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
 * When a shop asked to be called back, in India time, from its own words. Null when it named no time.
 * Kept inside calling hours, so "raat 9 baje" becomes 9 the next morning.
 */
export function callBackAt(lines: Line[], from = new Date()): string | null {
  const clauses = lines.filter((l) => l.who === 'shop').flatMap((l) => l.text.split(/[,;?!।\n]+|\.(?=\s|$)/))
  const timed = clauses.flatMap((c) => { const at = timeIn(c, from.getTime()); return at === null ? [] : [{ at, call: CALL.test(` ${norm(c)} `) }] })
  const pick = timed.filter((c) => c.call).at(-1) ?? timed.at(-1)
  if (!pick) return null
  const local = new Date(Math.ceil(pick.at / 60_000) * 60_000 + IST)
  const h = local.getUTCHours()
  if (h >= 20) local.setUTCDate(local.getUTCDate() + 1)
  if (h >= 20 || h < 9) local.setUTCHours(9, 0, 0, 0)
  return `${local.toISOString().slice(0, 19)}+05:30`
}
/** "call karna 5 baje" has no word for "busy" or "later", but it does ask for another call. */
const CALL_AT = / (baje|o clock|am|pm|बजे|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\p{L}+va?r) /u
const asksForCall = (said: string) => CALL.test(said) && CALL_AT.test(said) && callBackAt([{ who: 'shop', text: said }]) !== null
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

/** Keeps a detail only if the shop's own words contain it. No quote, no claim. */
export function verify(raw: any, questions: Question[], lines: Line[], what = ''): Found {
  const said = lines.filter((l) => l.who === 'shop').map((l) => ` ${norm(l.text)} `)
  const quoted = (q: unknown) => {
    const quote = clip(q, 200)
    return norm(quote) && said.some((s) => s.includes(` ${norm(quote)} `)) ? quote : ''
  }
  // The clause around the quote counts too, so trimming "ke aaspaas" off the quote does not hide it.
  const clauses = lines.filter((l) => l.who === 'shop').flatMap((l) => l.text.split(/[;?!।\n]+|,(?!\d)|\.(?=\s|$)/)).map((c) => ` ${norm(c)} `)
  const loose = (c: string) => ABOUT.test(c) || BOUND.test(c)
  const vague = (quote: string) => {
    const q = ` ${norm(quote)} `
    // Tax can be mentioned after the price, so everything from that line on counts.
    return loose(q) || clauses.some((c) => c.includes(q) && loose(c)) || said.slice(said.findLastIndex((s) => s.includes(q))).some((s) => TAX.test(s))
  }
  const answer: Found['answer'] = {}
  for (const a of Array.isArray(raw?.answers) ? raw.answers : []) {
    const q = questions.find((x) => x.id === a?.id)
    const quote = quoted(a?.quote)
    const value = clip(typeof a?.value === 'number' ? String(a.value) : a?.value, 80)
    if (!q || !quote || !value) continue
    const later = LATER.test(quote)
    if (later && q.kind !== 'money') continue
    if (q.kind === 'money') {
      // The first amount only: "5500-6000" must not become 55006000.
      const n = Number(value.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/)?.[0] ?? 0)
      // Another amount as large as half this one (not "1TB" or "2 kilo") means the quote does not settle which is the price.
      const amounts = numbersIn(quote)
      const rival = amounts.some((a) => a !== Math.round(n) && a >= n / 2)
      if (n > 0) answer[q.id] = { value: n, quote, by: amounts.includes(Math.round(n)) && !rival && !later && !vague(quote) ? 'shop' : 'unsure' }
    } else if (q.kind === 'yesno') {
      // The words must actually say it: a "no" needs a no-word, and a "yes" must not contain one.
      const no = NO.test(` ${norm(quote)} `)
      if (/^no$/i.test(value) && no) answer[q.id] = { value: 'No', quote, by: 'shop' }
      else if (/^yes$/i.test(value) && !no) answer[q.id] = { value: 'Yes', quote, by: 'shop' }
    } else if (!/warrant|guarant/i.test(q.label) || WARRANTY.test(quote)) answer[q.id] = { value, quote, by: 'shop' }
  }
  const promise = quoted(raw?.promiseQuote) && clip(raw?.promise, 140)
  const lang: Lang = langOf(lines.filter((l) => l.who === 'shop').at(-1)?.text ?? '') ?? (raw?.lang === 'en' ? 'en' : 'hinglish')
  const wrong = raw?.outcome === 'wrong_number'
  const asked = wrong ? '' : askedNow(lines, quoted(raw?.asked))
  const open = missing({ questions }, { answer })
  const again = lines.some((l) => l.who === 'rova' && /customer se pooch kar bataunga|check that with the customer/.test(l.text))
  const say = asked ? [checkLine(lang, what, again), open.length && followUp(open, lang)].filter(Boolean).join(' ') : clip(raw?.say, 240)
  return {
    answer,
    // Hanging up early loses the call, so "later" needs words that mean later.
    outcome: raw?.outcome === 'wrong_number' || (raw?.outcome === 'call_later' && said.some((s) => BUSY.test(s) || asksForCall(s))) ? raw.outcome : 'answered',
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
  const said = numbersIn(quote)
  if (!said.length) return true
  const at = lines.findIndex((l) => l.who === 'shop' && norm(l.text).includes(norm(quote)))
  return lines.some((l, i) => {
    const reply = lines[i + 1]
    if (i <= at || l.who !== 'rova' || reply?.who !== 'shop' || !checks(l.text)) return false
    const back = numbersIn(l.text)
    const yes = ` ${norm(reply.text)} `
    return said.every((n) => back.includes(n)) && back.every((n) => n === 1 || said.includes(n)) && AGREES.test(yes) && !NO.test(yes) && numbersIn(reply.text).every((n) => said.includes(n))
  })
}
/** After a real call, a price or time nobody agreed to is only a Maybe. */
export const onlyHeardBack = (f: Found, questions: Question[], lines: Line[]): Found => ({
  ...f,
  answer: Object.fromEntries(Object.entries(f.answer).map(([id, a]) => [id, a.by === 'shop' && ['money', 'time'].includes(questions.find((q) => q.id === id)?.kind ?? '') && !heardBack(a.quote, lines) ? { ...a, by: 'unsure' as const } : a])),
})

const priceQ = (j: Job) => j.questions.find((q) => q.kind === 'money')
const timeQ = (j: Job) => j.questions.find((q) => q.kind === 'time')
/** A flat "no" to being available ends the questions. */
export const unavailable = (j: Pick<Job, 'questions'>, s: Pick<Shop, 'answer'>) => j.questions.some((q) => q.kind === 'yesno' && /avail|stock|open/i.test(q.label) && s.answer[q.id]?.value === 'No')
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

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`
export const show = (f: Fact | undefined, kind: Kind) => (!f ? '' : kind === 'money' ? rupees(Number(f.value)) : String(f.value))

/** Works out who is cheapest, fastest and best rated, from proven answers only, and says why. */
export function recommend(j: Job) {
  const [pq, tq] = [priceQ(j), timeQ(j)]
  const ok = j.shops.filter((s) => s.status === 'answered' && !unavailable(j, s))
  const price = (s: Shop) => (pq && s.answer[pq.id] && s.answer[pq.id]!.by !== 'unsure' ? Number(s.answer[pq.id]!.value) : null)
  const hours = (s: Shop) => (tq && s.answer[tq.id] ? hoursIn(String(s.answer[tq.id]!.value)) : null)
  const least = (f: (s: Shop) => number | null, from = ok) => from.filter((s) => f(s) !== null).sort((a, b) => f(a)! - f(b)!)[0]
  const full = ok.filter((s) => missing(j, s).length === 0)
  const cheapest = least(price)
  const fastest = least(hours)
  const rated = [...ok].filter((s) => s.rating && (s.ratings ?? 0) >= 10).sort((a, b) => b.rating! - a.rating!)[0]
  const best = pq ? least(price, full) : (least(hours, full) ?? full[0])
  const why: string[] = []
  if (best) {
    const p = price(best)
    if (p !== null) {
      why.push(`${best.name} has the lowest fully confirmed price, ${rupees(p)}.`)
      const top = Math.max(...ok.map((s) => price(s) ?? 0))
      if (top > p) why.push(`That is ${rupees(top - p)} less than the highest quote.`)
      if (j.budget && p > j.budget) why.push(`It is ${rupees(p - j.budget)} over your budget.`)
    } else why.push(`${best.name} answered everything you asked.`)
    if (fastest && fastest !== best && hours(fastest)! < (hours(best) ?? Infinity)) {
      const fp = price(fastest)
      why.push(`${fastest.name} is faster (${fastest.answer[tq!.id]!.value})${fp !== null && p !== null && fp > p ? `, for ${rupees(fp - p)} more` : ''}.`)
    }
    if (rated && rated !== best && rated.rating! > (best.rating ?? 0)) why.push(`${rated.name} is the best rated, at ${rated.rating}.`)
  }
  for (const s of ok) {
    const p = price(s)
    if (s !== best && p !== null && (!best || price(best) === null || p < price(best)!)) why.push(`${s.name} said ${rupees(p)}, but did not confirm ${list(missing(j, s).map((q) => q.label.toLowerCase().replace(/^available$/, 'availability')), 'and')}.`)
  }
  return { best, cheapest, fastest, rated, why: why.join(' '), answered: ok.length }
}

const same = (a: string, b: string) => norm(a) === norm(b)
const digits = (s: string) => s.replace(/\D/g, '').slice(-10)
/** What this shop told you before, newest first. Samples never count as memory. */
export function history(jobs: Job[], s: Pick<Shop, 'name' | 'phone'>, except?: string) {
  return jobs.filter((j) => j.id !== except && !j.sample).flatMap((j) => j.shops.filter((x) => x.at && x.status === 'answered' && (same(x.name, s.name) || (digits(s.phone).length === 10 && digits(x.phone) === digits(s.phone)))).map((x) => {
    const q = priceQ(j)
    const f = q && x.answer[q.id]
    return { job: j, at: x.at!, text: `${f ? `${show(f, 'money')} for ` : ''}${j.what}`, chosen: j.chosen === x.id }
  })).sort((a, b) => b.at.localeCompare(a.at))
}
/** Earlier requests about nearly the same thing. */
export function similar(jobs: Job[], what: string, except?: string) {
  const words = new Set(norm(what).split(' ').filter((w) => w.length > 2))
  return jobs.filter((j) => {
    if (j.id === except || j.sample || !j.shops.some((s) => s.status === 'answered')) return false
    const mine = norm(j.what).split(' ').filter((w) => w.length > 2)
    return mine.length > 0 && words.size > 0 && mine.filter((w) => words.has(w)).length / Math.min(mine.length, words.size) >= 0.6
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
  const d = phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0+/, '')
  const local = d.length === 12 && d.startsWith('91') ? d.slice(2) : d
  return /^[1-9]\d{9}$/.test(local) ? `+91${local}` : null
}
/** Automated calls stay inside 9 am to 8 pm India time. */
export const callingHours = (now = new Date()) => {
  const h = (now.getUTCHours() + 5.5 + now.getUTCMinutes() / 60) % 24
  return h >= 9 && h < 20
}
