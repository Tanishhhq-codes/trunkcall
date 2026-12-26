/** Calls to people you know. A real one goes through the server, which holds your saved contacts and your yes. */
import { addDays, callBackAt, type Line } from '../shared/core.ts'
import type { Message, PersonResult } from '../shared/person.ts'
import { addTask, current, editMessage, note, today } from './store.ts'
import { post } from './voice.ts'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const contactOf = (m: Message) => current().contacts.find((c) => c.id === m.contact)

/** Writes down how it went, and turns what they asked into follow-ups. */
export function finishMessage(m: Message, lines: Line[], r: PersonResult, extra: Partial<Message> = {}) {
  const name = contactOf(m)?.name ?? m.to
  editMessage(m.id, { ...extra, result: r, status: r.outcome, lines: current().settings.keepTranscripts ? lines : [], note: extra.note })
  for (const q of r.asks) addTask({ title: `${name} asked: “${q}”`, who: 'me', due: today() })
  if (r.outcome === 'call_later') {
    const at = callBackAt(lines) ?? undefined
    addTask({ title: `Call ${name} again: “${m.text}”`, who: 'me', due: at?.slice(0, 10) ?? addDays(today(), 1), at })
  }
}

/** Your yes to this contact and these exact words, and then the call. */
export async function callPerson(m: Message) {
  const { code, name, lang } = current().settings
  const { id } = await post<{ id: string }>('approve/person', { contact: m.contact, kind: m.kind, text: m.text, answer: m.answer, lang, name, voice: current().settings.speaker, code })
  note(`Approved calling ${contactOf(m)?.name}: “${m.text}”`)
  editMessage(m.id, { status: 'calling', mode: 'live', at: new Date().toISOString(), approval: id, callId: undefined, result: undefined, note: undefined, lines: [] })
  try {
    const { id: callId } = await post<{ id: string }>('call', { approval: id, code })
    editMessage(m.id, { callId })
    void follow(m.id)
  } catch (e) {
    editMessage(m.id, { status: 'failed', note: (e as Error).message })
  }
}
const following = new Set<string>()
async function follow(mid: string) {
  if (following.has(mid)) return
  following.add(mid)
  try {
    for (;;) {
      await wait(12_000)
      const m = current().messages.find((x) => x.id === mid)
      if (!m?.callId || m.status !== 'calling') return
      const { code } = current().settings
      const r = await post<{ state: string; lines?: Line[]; seconds?: number }>('call/status', { id: m.callId, code }).catch(() => ({ state: Date.now() - Date.parse(m.at!) > 20 * 60_000 ? 'failed' : 'calling' }) as { state: string; lines?: Line[]; seconds?: number })
      if (r.state === 'calling') continue
      if (r.state !== 'ended') return editMessage(mid, { status: r.state === 'no_answer' ? 'no_answer' : 'failed', note: r.state === 'failed' ? 'The call did not go through.' : undefined })
      return await post<PersonResult>('read', { call: m.callId, code, today: today() }).then((read) => finishMessage(m, r.lines!, read, { seconds: r.seconds }), (e) => editMessage(mid, { lines: r.lines!, status: 'failed', note: `The call finished, but I could not read it. ${(e as Error).message}` }))
    }
  } finally {
    following.delete(mid)
  }
}
/** Picks up calls that were under way when the page was closed. One closed while dialling is never dialled again. */
export function resumeMessages() {
  for (const m of current().messages) if (m.status === 'calling') {
    if (m.callId) void follow(m.id)
    else editMessage(m.id, { status: 'failed', note: 'trunkcall was closed while dialling, so it does not know if this call went through.' })
  }
}
