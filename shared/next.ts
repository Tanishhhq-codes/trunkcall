/** What someone means by a short follow-up in the chat, such as "try again" or "wrong number". Read here and not by the AI, which would make up a new message. */
import { dialable } from './core.ts'

export interface Next { do: 'again' | 'text' | 'number' | 'other' | 'repeat' | 'help' | 'thanks' | 'cancel' | 'code'; /** Whom to call again, if they said. */ who?: string }
const RULES: [Next['do'], RegExp][] = [
  ['cancel', /^(cancel|stop|start (over|again|fresh)|restart|reset|never ?mind|rehne do|chhodo|jaane do|रहने दो|कैंसल)$/i],
  ['thanks', /^((ok|okay|great|nice|cool) )?(thanks|thank (you|u)|thx|shukriya|dhanyavaa?d|dhanyawaa?d|शुक्रिया|धन्यवाद)( (so much|a lot|ji|bhai))?$/i],
  ['help', /^(hi|hello|hey|namaste|नमस्ते|help( me)?|what can (you|u) do|what else can (you|u) do|how does (this|it) work|(tum |aap )?kya kar sakt[ei] ho)$/i],
  ['repeat', /^(what did .{1,40} say|what happened|(show|tell) me (the )?(result|answer|reply)( again)?|(usne |unhone )?kya (bola|kaha|bole)|kya hua)$/i],
  ['code', /^((i )?(did not|didn'?t|haven'?t) (get|got|receive)( (a|the|any))? code|(please )?(re-?send|send)( me)?( (a|the|another))?( new)? code( again)?|(new|another) code|code (nahi|nahin) (aaya|mila))$/i],
  ['number', /^((that('?s| is| was) )?(the |a )?(wrong|galat) number( (hai|tha))?|(change|edit|correct|fix)( the| his| her| their| my)? number|number (galat hai|change karo|badlo|badal do))$/i],
  ['text', /^((change|edit|correct|fix)( the| my)? message|(send )?(another|a new|a different|new|different) message|message (change karo|badlo|badal do))$/i],
  ['other', /^((please )?(call|try|ring|show)( me)? )?(the )?(another|next|other|different|agl[ai]|koi aur|doosri|dusri)( (one|ones|shop|shops|business|dukaa?n|wal[ai]))?( (karo|try karo))?$/i],
]
const AGAIN = /(?<![\p{L}\p{M}])(again|agai|agin|agian|retry|re-?dial|dobara|dubara|(ph|f)ir ?se|once more|one more time|दोबारा|दुबारा|फिर से)(?![\p{L}\p{M}])/giu
const FILL = /(?<![\p{L}\p{M}])(please|pls|plz|can|could|you|i|want|to|try|trying|call|calling|ring|ringing|phone|dial|him|her|them|it|the|same|person|shop|number|now|ok|okay|and|karo|karna|kar|do|lagao|ko|usko|unko|use|ji|na|once|कॉल|करो|को|लगाओ)(?![\p{L}\p{M}])/giu

export function nextOf(raw: string): Next | undefined {
  const said = raw.trim().replace(/[.!?,।\s]+$/u, '').replace(/’/g, "'").replace(/\s+/g, ' ')
  const rule = RULES.find(([, r]) => r.test(said))
  if (rule) return { do: rule[0] }
  const rest = said.replace(AGAIN, ' ')
  // The caller checks that `who` is somebody it knows, so "tell Mom I will never do it again" stays a new request.
  return rest === said ? undefined : { do: 'again', who: rest.replace(FILL, ' ').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim() }
}

const NUMBER = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9](?:[\s-]?\d){9}(?!\d)/
/** A mobile number somewhere in a sentence, and the sentence without it. */
export function numberIn(said: string) {
  const found = NUMBER.exec(said)?.[0]
  return { phone: (found && dialable(found)) || '', rest: found ? said.replace(found, ' ').replace(/\s+/g, ' ').trim() : said }
}
/** "him" or "usko": the person last spoken about. */
export const isThem = (who: string) => /^(him|her|them|he|she|they|usko|unko|use|unhe|usse|unse|same person|उसको|उनको|उसे|उन्हें)$/i.test(who.trim())
