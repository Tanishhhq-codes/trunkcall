/** Calls to people you know: who is meant, the exact words delivered, and what they said back. */
import type { Fact, Lang, Line } from './core.ts'
import { INTENTS, objects } from './talk.ts'

/** Someone you added yourself. trunkcall never adds one. */
export interface Contact { id: string; name: string; phone: string; relation: string }
export type MessageStatus = 'new' | 'queued' | 'calling' | 'answered' | 'declined' | 'no_answer' | 'call_later' | 'wrong_number' | 'refused' | 'failed'
export interface Message {
  id: string; /** Who you named, as you said it. */ to: string; contact?: string; kind: 'tell' | 'ask'
  /** How a question can be answered. */ answer: 'yesno' | 'text'
  /** Your words. Nothing is added to them but who they are from. */ text: string
  createdAt: string; status: MessageStatus; lines: Line[]; approval?: string; callId?: string; at?: string; seconds?: number; mode?: 'live' | 'practice'; note?: string
  result?: PersonResult
}
export interface PersonResult {
  outcome: 'answered' | 'declined' | 'call_later' | 'wrong_number' | 'refused'
  /** Whether your exact words were spoken on the call. */
  delivered: boolean
  /** They talked over it, so only the start was said. */
  partly?: { said: string; unsaid: string }
  /** Everything they said after hearing it, word for word. */
  words: string[]
  /** For a question: their answer, sure only when their own words prove it. */
  reply?: Fact
  /** What they asked that your message does not cover. */
  asks: string[]
}

const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
/** Different words for the same relation. Spelling only: it never guesses who someone is. */
const SAME = ['mom mum mummy mommy maa ma mother amma मम्मी माँ मां अम्मा', 'dad daddy papa father pitaji baba पापा पिताजी', 'brother bro bhai bhaiya भाई भैया', 'sister sis didi behen behan बहन दीदी', 'wife patni biwi पत्नी', 'husband pati पति', 'friend dost yaar दोस्त', 'grandmother grandma nani dadi नानी दादी', 'grandfather grandpa nana dada नाना दादा'].map((x) => x.split(' ').map(norm))
const alike = (a: string, b: string) => a === b || SAME.some((g) => g.includes(a) && g.includes(b))
/** Every contact this could mean. One is a match, none is unknown, and more than one has to be asked. */
export function matches(contacts: Contact[], to: string): Contact[] {
  const t = norm(to).replace(/^(my|mere|meri|mera|मेरे|मेरी|मेरा) /, '')
  if (!t) return []
  const full = contacts.filter((c) => norm(c.name) === t)
  // A full name settles it, unless two people share it.
  if (full.length) return full
  return contacts.filter((c) => norm(c.name).split(' ')[0] === t || alike(norm(c.name), t) || (!!c.relation && alike(norm(c.relation), t)))
}

/** The one line that carries your message. It is quoted, so nobody can take it for the AI's own words or for you speaking. */
export const messageLine = (name: string, kind: Message['kind'], text: string, lang: Lang) => {
  const own = text.trim().replace(/\s+/g, ' ')
  return lang === 'en' ? `${name} ${kind === 'ask' ? 'asks' : 'says'}: "${own}"` : `${name} ${kind === 'ask' ? 'ne poocha hai' : 'ka message hai'}: "${own}"`
}

const YES = / (haan|han|haa|ha|ji|yes|yeah|yep|sure|ok|okay|bilkul|boliye|bolo|bataiye|batao|kahiye|theek|go ahead|please do|हाँ|हां|जी|बोलिए|बोलो|बताइए|बताओ|कहिए|ठीक|बिल्कुल) /u
const NO = / (nahi|nahin|nai|no|nope|not now|mat|rehne do|rehne dijiye|नहीं|नही|मत|रहने) /u
const is = (id: string, said: string) => INTENTS.find((i) => i.id === id)!.hear.test(said)
export type Heard = 'objects' | 'wrongNumber' | 'callLater' | 'asksToBook' | 'who' | 'hold' | 'asks' | 'no' | 'yes' | 'answer'
/** What one thing they said does to the call. An objection comes first, always. */
export function hear(text: string): Heard {
  const said = ` ${norm(text)} `
  if (objects([{ who: 'shop', text }])) return 'objects'
  if (is('wrong', said)) return 'wrongNumber'
  if (is('later', said)) return 'callLater'
  if (is('robot', said) || is('who', said)) return 'who'
  if (/[?]\s*$/.test(text)) return 'asks'
  if (is('buy', said)) return 'asksToBook'
  if (is('hold', said)) return 'hold'
  if (NO.test(said)) return 'no'
  if (YES.test(said)) return 'yes'
  return 'answer'
}

/** How much of the message was spoken, word for word and in order. It may take more than one turn when they talk over it. */
function spokenPart(lines: Line[], own: string) {
  const words = own.split(/\s+/).filter((w) => norm(w)), plain = words.map(norm)
  let at = -1, done = 0
  lines.forEach((l, i) => {
    if (l.who !== 'rova' || done === words.length) return
    const said = ` ${norm(l.text)} `
    let n = words.length - done
    while (n && !said.includes(` ${plain.slice(done, done + n).join(' ')} `)) n--
    // One or two matching words prove nothing, unless they are all that was left.
    if (n < Math.min(3, words.length - done)) return
    if (at < 0) at = i
    done += n
  })
  return { at, said: words.slice(0, done).join(' '), unsaid: words.slice(done).join(' ') }
}

/** What came of a call, from its transcript alone. `read` is the AI's reading of a question's answer, already checked against their words. */
export function personResult(lines: Line[], message: string, read?: { reply?: Fact; outcome?: string }): PersonResult {
  // The agent may write "TJ ka message hai" in Devanagari. What must be word for word is the part in quotes.
  const own = message.match(/"([\s\S]+)"$/)?.[1] ?? message
  const whole = lines.findIndex((l) => l.who === 'rova' && norm(l.text).includes(norm(own))), part = spokenPart(lines, own)
  const at = whole >= 0 ? whole : part.at
  const theirs = (from: number) => lines.slice(from).filter((l) => l.who === 'shop').map((l) => l.text)
  const before = lines.slice(0, at < 0 ? undefined : at).filter((l) => l.who === 'shop').map((l) => hear(l.text))
  const heard = theirs(0).map(hear)
  const delivered = whole >= 0 || (part.at >= 0 && !part.unsaid)
  const outcome = objects(lines) ? 'refused' : heard.includes('wrongNumber') || read?.outcome === 'wrong_number' ? 'wrong_number' : at < 0 && before.at(-1) === 'no' ? 'declined' : heard.at(-1) === 'callLater' || read?.outcome === 'call_later' ? 'call_later' : 'answered'
  const words = at >= 0 ? theirs(at + 1) : theirs(0)
  return {
    outcome, delivered, words, ...(!delivered && at >= 0 && { partly: { said: part.said, unsaid: part.unsaid } }), ...(outcome === 'answered' && delivered && read?.reply && { reply: read.reply }),
    asks: words.flatMap((w) => w.split(/(?<=[?!।])\s*|(?<=\.)\s+/)).filter((w) => /\?\s*$/.test(w) && hear(w) === 'asks').map((w) => w.trim().slice(0, 200)),
  }
}
