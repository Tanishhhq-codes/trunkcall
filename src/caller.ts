/** Works through the queue, one call at a time, and picks up where it left off after a reload. */
import { addDays, callBackAt, type Found, type Job, type Line, type Shop } from '../shared/core.ts'
import { recording, SCRIPTS } from './sample.ts'
import { addTask, current, editJob, editShop, setCallBack, today } from './store.ts'
import { post, say } from './voice.ts'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const now = () => new Date().toISOString()

/** A shop's "5 o'clock" is on its own wall: India's for rupee requests, otherwise yours. In minutes ahead of UTC. */
const wallClock = (j: Job) => ((j.currency ?? 'INR') === 'INR' ? 330 : -new Date().getTimezoneOffset())
/** Turns a finished conversation into answers, follow-ups and memory. */
export function finish(j: Job, s: Shop, lines: Line[], found: Found, extra: Partial<Shop> = {}) {
  // What you corrected by hand always wins.
  const mine = Object.fromEntries(Object.entries(s.answer).filter(([, f]) => f.by === 'you'))
  editShop(j.id, s.id, { ...extra, lines: current().settings.keepTranscripts ? lines : [], answer: { ...s.answer, ...found.answer, ...mine }, status: found.outcome, at: extra.at ?? now(), note: undefined })
  if (found.promise) addTask({ title: found.promise.text, who: s.name, due: found.promise.due ?? addDays(today(), 1), from: j.id, shop: s.id })
  if (found.outcome === 'call_later') {
    // "In an hour" counts from the end of the call, not from when trunkcall got round to reading it.
    const at = callBackAt(lines, extra.at ? new Date(Date.parse(extra.at) + (extra.seconds ?? 0) * 1000) : new Date(), wallClock(j)) ?? undefined
    setCallBack(j.id, s.id, { title: `Call ${s.name} again about ${j.what}`, due: at?.slice(0, 10) ?? found.promise?.due ?? addDays(today(), 1), at })
  } else if (extra.mode !== 'practice') setCallBack(j.id, s.id)
}
/** One tap on "Call again": opens the usual go-ahead for this shop alone. It dials nothing; only approving does. */
export function askAgain(jid: string, sid: string) {
  editJob(jid, (j) => (j.chosen || j.shops.some((s) => s.status === 'calling' || s.status === 'queued') ? {} : {
    shops: j.shops.map((s) => (s.id === sid ? { ...s, status: 'new', picked: true, note: undefined } : s.status === 'new' ? { ...s, picked: false } : s)),
  }))
}
export async function readCall(j: Job, s: Shop, lines: Line[], extra: Partial<Shop> = {}) {
  finish(j, s, lines, await post<Found>('read', { call: s.callId, code: current().settings.code, today: today() }), extra)
}

async function play(j: Job, s: Shop) {
  const script = SCRIPTS[s.name]!
  const at = now()
  editShop(j.id, s.id, { status: 'calling', lines: [], at })
  await wait(script.lines.length ? 1100 : 2600)
  for (let i = 1; i <= script.lines.length; i++) {
    editShop(j.id, s.id, { lines: script.lines.slice(0, i) })
    // Recorded with Bulbul once, so replaying is free. Only while you are watching.
    const line = script.lines[i - 1]!
    await say(line.text, current().settings.voice === 'off' || !location.hash.includes(j.id) ? 'off' : 'device', 'hinglish', line.who, current().settings.voice === 'off' || !location.hash.includes(j.id) ? undefined : recording(line))
    await wait(350)
  }
  editShop(j.id, s.id, { status: script.status, answer: script.answer, at, seconds: script.lines.length * 9 })
  if (script.promise) addTask({ title: script.promise, who: s.name, due: addDays(today(), 1), from: j.id, shop: s.id })
}

async function live(j: Job, s: Shop) {
  const { code } = current().settings
  let { callId, at } = s
  if (s.status === 'queued') {
    at = now()
    editShop(j.id, s.id, { status: 'calling', mode: 'live', at, callId: undefined, note: undefined, lines: [], approval: undefined })
    try {
      callId = (await post<{ id: string }>('call', { approval: s.approval, code })).id
      editShop(j.id, s.id, { callId })
    } catch (e) {
      // Whatever stopped this call would stop the rest too.
      editJob(j.id, (x) => ({ shops: x.shops.map((y) => (y.id === s.id ? { ...y, status: 'failed', note: (e as Error).message } : y.status === 'queued' ? { ...y, status: 'new' } : y)) }))
      return
    }
  }
  // Closed in the moment of dialling: never dial again without asking.
  if (!callId) return editShop(j.id, s.id, { status: 'failed', note: 'trunkcall was closed while dialling, so it does not know if this call went through.' })
  for (;;) {
    await wait(12_000)
    if (!current().jobs.some((x) => x.id === j.id)) return
    const r = await post<{ state: string; lines?: Line[]; seconds?: number; objected?: boolean }>('call/status', { id: callId, code }).catch(() => ({ state: Date.now() - Date.parse(at!) > 20 * 60_000 ? 'failed' : 'calling' }) as { state: string; lines?: Line[]; seconds?: number; objected?: boolean })
    if (r.state === 'calling') continue
    if (r.state !== 'ended') return editShop(j.id, s.id, { status: r.state === 'no_answer' ? 'no_answer' : 'failed', note: r.state === 'failed' ? 'The call did not go through.' : undefined })
    const extra = { seconds: r.seconds, at, callId }
    // They did not want this call. Their answers are not used, and the server will never dial them again.
    if (r.objected) {
      setCallBack(j.id, s.id)
      return editShop(j.id, s.id, { ...extra, lines: current().settings.keepTranscripts ? r.lines! : [], status: 'refused', note: 'trunkcall will not ring this number again.' })
    }
    return readCall(j, { ...s, callId }, r.lines!, extra).catch((e) => editShop(j.id, s.id, { ...extra, lines: r.lines!, status: 'failed', note: `The call finished, but I could not read it. ${(e as Error).message}` }))
  }
}

/** Safe to call at any time: only one tab works the queue. */
export function work() {
  const run = async () => {
    for (;;) {
      const all = current().jobs.flatMap((j) => j.shops.map((s) => ({ j, s })))
      const next = all.find(({ s }) => s.status === 'calling' && s.mode !== 'practice') ?? all.find(({ s }) => s.status === 'queued')
      if (!next) return
      await (next.j.sample ? play : live)(next.j, next.s)
    }
  }
  void navigator.locks?.request('trunkcall-calls', { ifAvailable: true }, (lock) => (lock ? run() : undefined))
}
export const stopQueue = (jid: string) => editJob(jid, (j) => ({ shops: j.shops.map((s) => (s.status === 'queued' ? { ...s, status: 'new' } : s)) }))
