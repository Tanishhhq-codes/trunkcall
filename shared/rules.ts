/** The one check every phone call must pass. The server uses it before dialling, and the state machine in flow.ts uses the same function, so what is proven is what runs. */

/** A yes from the user: one number, one exact text, one call. */
export interface Approval { id: string; kind: 'shop' | 'person'; phone: string; /** Everything that will be said or asked, as one string. */ text: string; /** The saved contact, for a personal call. */ contact?: string; /** When it was given, in milliseconds. */ at: number; used: boolean }
/** The call someone now wants to place. Numbers are in +91 form. */
export interface Ask { kind: 'shop' | 'person'; phone: string; text: string; contact?: string }
/** What the server knows at this moment. */
export interface World { /** The hour calling stops, if not 7 pm. */ until?: number;
  contacts: { id: string; phone: string }[]
  /** Numbers whose owner objected. */
  blocked: string[]
  /** Numbers with a call under way, or one that ended but has not been checked for an objection. */
  busy: string[]
  today: number; cap: number; now: Date
}
export type Refusal = 'not_approved' | 'used' | 'expired' | 'changed' | 'not_a_contact' | 'do_not_call' | 'busy' | 'hours' | 'cap'

/** An approval is for now, not for next week. */
export const APPROVAL_LASTS = 60 * 60_000

/** "Try it" calls may run until 10 pm: people ring their own phone, moments after asking for it. */
export const TRY_UNTIL = 22
/** Automated calls stay between 10 am and 7 pm India time. Infinity is for the site admin alone, who may call at any hour. */
export const callingHours = (now = new Date(), until = 19) => {
  const h = (now.getUTCHours() + 5.5 + now.getUTCMinutes() / 60) % 24
  return until === Infinity || (h >= 10 && h < until)
}

/** Null means the call may be placed. Anything else is the reason it may not. */
export function mayDial(a: Approval | undefined, ask: Ask, w: World): Refusal | null {
  if (!a) return 'not_approved'
  if (a.used) return 'used'
  if (a.kind !== ask.kind || a.phone !== ask.phone || a.text !== ask.text || a.contact !== ask.contact) return 'changed'
  const age = w.now.getTime() - a.at
  // Written so that a time or a limit that is not a number refuses the call.
  if (!(age >= 0 && age <= APPROVAL_LASTS)) return 'expired'
  if (ask.kind === 'person' && !w.contacts.some((c) => c.id === ask.contact && c.phone === ask.phone)) return 'not_a_contact'
  if (w.blocked.includes(ask.phone)) return 'do_not_call'
  if (w.busy.includes(ask.phone)) return 'busy'
  if (!callingHours(w.now, w.until)) return 'hours'
  if (!(w.today < w.cap)) return 'cap'
  return null
}
