/** A party line: a few people answer the same call as shops, each on their own phone, and the answers land side by side. */
import type { Fact, Job, Lang, Line, Question, Shop, Status } from './core.ts'

/** Sarvam's pay-as-you-go plan carries four calls at once and rejects a fifth. */
export const SEATS = 4
/** How long a party line and everything said on it is kept by our server, in seconds. */
export const PARTY_LASTS = 86_400
export type SeatStatus = Extract<Status, 'new' | 'calling' | 'answered' | 'call_later' | 'wrong_number' | 'refused' | 'no_answer' | 'failed'>
/** What everyone holding the link may see. Never a phone number. */
export interface Seat { id: string; shop: string; status: SeatStatus; lines: Line[]; answer: Record<string, Fact>; at?: string; seconds?: number; note?: string }
export interface Party { id: string; host: string; what: string; questions: Question[]; lang: Lang; createdAt: string; seats: Seat[] }
/** "code" texts a code to each number. "listed" trusts the owner's CALL_ONLY list, on the owner's own computer. */
export type TryMode = 'off' | 'code' | 'listed'

/** The first request, ready to go, so trying it needs no typing and no AI. */
export const FIRST: Pick<Party, 'what' | 'questions'> = {
  what: '1TB SSD',
  questions: [
    { id: 'price', label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the final price would be' },
    { id: 'stock', label: 'Available', kind: 'yesno', hi: 'abhi stock mein hai kya', en: 'whether it is in stock now' },
    { id: 'warranty', label: 'Warranty', kind: 'text', hi: 'warranty kitni hai', en: 'what the warranty is' },
  ],
}
/** Names are spoken aloud and handed to the calling agent, so they may hold a name and nothing that reads like an instruction. */
export const personName = (v: unknown) => { const s = String(v ?? '').trim().replace(/\s+/g, ' '); return /^[\p{L}\p{M}][\p{L}\p{M} .'’-]{0,29}$/u.test(s) ? s : '' }
export const shopName = (v: unknown) => { const s = String(v ?? '').trim().replace(/\s+/g, ' '); return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} &'’-]{0,29}$/u.test(s) ? s : '' }

/** The same shape as any other request, so the slips and the best pick work unchanged. */
export const asJob = (p: Party): Job => ({
  id: p.id, what: p.what, search: '', place: '', budget: null, count: p.seats.length, questions: p.questions, createdAt: p.createdAt, currency: 'INR',
  shops: p.seats.map((s): Shop => ({ ...s, name: s.shop, phone: '', picked: true, mode: 'live' })),
})
