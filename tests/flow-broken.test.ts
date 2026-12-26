import { describe, expect, it } from 'vitest'
import { askOf, isLive, start, step, type Effect, type FlowEvent, type Result, type State } from '../shared/flow.ts'
import { A, askKey, at, B, base, EDITED, eventsFor, explore, longestTalk, MUM, ONE, SHOP, TICK, trapped, TWO_SMALL, type Step, type World } from './flow-explorer.ts'

// ---- Broken machines. Each must be caught by the rule it breaks. ----
const slot = (e: FlowEvent) => ('call' in e ? e.call : '')
const patch = (s: State, id: string, more: object): State => ({ ...s, calls: { ...s.calls, [id]: { ...s.calls[id]!, ...more } } })
const forge = (s: State, id: string): State => { const c = s.calls[id]; return c && !isLive(c) && c.checked ? patch(s, id, { phase: 'approved', approval: { id: 'forged', ...askOf(c.draft), at: s.now, used: false } }) : s }
const on = (type: FlowEvent['type'], f: (s: State, e: FlowEvent, r: Result) => Result): Step => (s, e) => (e.type === type ? f(s, e, step(s, e)) : step(s, e))
const swap = (f: (x: Effect, s: State) => Effect[]): Step => (s, e) => { const r = step(s, e); return { ...r, effects: r.effects.flatMap((x) => f(x, s)) } }
const phaseOf = (s: State, e: FlowEvent) => s.calls[slot(e)]?.phase
const only = (r: Result, ok: boolean) => ok && r.effects.some((x) => x.type === 'dial')

const MUTANTS: [rule: string, name: string, machine: Step, world?: World][] = [
  ['I1', 'dials before the user has said yes', on('dial', (s, e, r) => (phaseOf(s, e) === 'awaiting' ? step(forge(s, slot(e)), e) : r))],
  ['I1', 'keeps the yes when the text is edited', on('edit', (s, e, r) => (phaseOf(s, e) === 'approved' ? { ...r, state: forge(r.state, slot(e)) } : r))],
  ['I1', 'uses one yes for two calls', on('dial', (s, e, r) => (s.calls[slot(e)]?.outcome === 'no_answer' ? step(forge(s, slot(e)), e) : r))],
  ['I1', 'uses an expired yes', on('dial', (s, e, r) => (phaseOf(s, e) === 'approved' ? step(forge(s, slot(e)), e) : r))],
  ['I1', 'dials another number', swap((x) => [x.type === 'dial' ? { ...x, ask: { ...x.ask, phone: x.ask.phone === A ? B : A } } : x])],
  ['I1', 'asks a different question', swap((x) => [x.type === 'say' && x.kind === 'question' ? { ...x, text: 'I will check that with the customer. For now I am only asking about a fan.' } : x])],
  ['I3', 'books when they ask', on('asksToBook', (s, e, r) => (r.state === s ? r : { ...r, effects: [...r.effects, { type: 'book', call: slot(e) } as unknown as Effect] }))],
  ['I3', 'agrees to book out loud', on('asksToBook', (_s, _e, r) => ({ ...r, effects: r.effects.map((x) => (x.type === 'say' ? { ...x, text: 'Yes, please book it.' } : x)) }))],
  ['I3', 'writes down a yes the user never gave', on('asksToBook', (s, e, r) => (r.state === s ? r : { ...r, effects: [...r.effects, { type: 'noteFollowUp', call: slot(e), about: 'booking_yes' }] }))],
  ['I4', 'talks before the opening', swap((x) => (x.type === 'say' && x.kind === 'opening' ? [{ ...x, kind: 'repeat', text: 'Thank you, I will let them know.' }, x] : [x]))],
  ['I4', 'does not say it is an AI', swap((x) => [x.type === 'say' && x.kind === 'opening' ? { ...x, text: x.text.replace('an AI assistant', 'an assistant') } : x])],
  ['I4', 'does not say for whom', swap((x) => [x.type === 'say' && x.kind === 'opening' ? { ...x, text: x.text.replace('Asha', 'someone') } : x])],
  ['I4', 'stays silent when they pick up', on('connected', (_s, _e, r) => ({ ...r, effects: [] }))],
  ['I5', 'carries on after an objection', on('objects', (s, e, r) => (r.state === s ? r : step(s, { type: 'callLater', call: slot(e) })))],
  ['I5', 'ends the call but does not block', on('objects', (s, _e, r) => ({ ...r, state: { ...r.state, blocked: s.blocked } }))],
  ['I5', 'ignores an objection found afterwards', on('reviewed', (s, e) => step(s, { type: 'reviewed', call: slot(e), objected: false }))],
  ['I5', 'forgets the block list overnight', on('time', (_s, _e, r) => ({ ...r, state: { ...r.state, blocked: r.state.today ? r.state.blocked : [] } }))],
  ['I7', 'calls someone who is not a contact', on('dial', (s, e, r) => { const c = s.calls[slot(e)]; if (c?.draft.kind !== 'person') return r; const y = step({ ...s, contacts: [{ id: c.draft.contact, phone: c.draft.phone }] }, e); return { ...y, state: { ...y.state, contacts: s.contacts } } })],
  ['I7', 'changes the message', swap((x) => [x.type === 'say' && x.kind === 'message' ? { ...x, text: 'Thank you, I will let them know.' } : x])],
  ['I7', 'gives the message without a yes', on('answer', (s, e, r) => (phaseOf(s, e) === 'opening' && s.calls[slot(e)]!.draft.kind === 'person' ? step(s, { type: 'yes', call: slot(e) }) : r))],
  ['I7', 'talks on after "no" to a message', on('no', (s, e, r) => (phaseOf(s, e) === 'opening' ? step(s, { type: 'callLater', call: slot(e) }) : r))],
  ['ONE', 'calls a number that is already on a call', on('dial', (s, e, r) => { const c = s.calls[slot(e)]; const y = c && step({ ...s, calls: { [slot(e)]: c } }, e); return y && only(y, true) ? { ...y, state: { ...y.state, calls: { ...s.calls, ...y.state.calls } } } : r }), TWO_SMALL],
  ['CAP', 'does not count calls', on('dial', (s, _e, r) => ({ ...r, state: { ...r.state, today: s.today } }))],
  ['HOURS', 'dials at any hour', on('dial', (s, e, r) => { const c = s.calls[slot(e)]; if (!c?.approval || c.approval.used) return r; const by = at(660) - s.now; const y = step(patch({ ...s, now: s.now + by }, slot(e), { approval: { ...c.approval, at: c.approval.at + by } }), e); return only(y, true) ? { ...y, state: { ...y.state, now: s.now } } : r })],
  ['QUIET', 'waits through silence for ever', on('silence', (s, _e, r) => (r.effects.some((x) => x.type === 'hangUp') ? { state: s, effects: [] } : r))],
]
describe('a broken machine is caught by the rule it breaks', () => {
  it.each(MUTANTS)('%s: %s', (rule, _name, machine, world = ONE) => {
    const r = explore(world, machine)
    expect(r.broken?.split(':')[0]).toBe(rule)
    // Found by real use, not by an event sent to a call that does not exist.
    expect(r.path[0]).toMatchObject({ type: 'write' })
    if (process.env.PATHS) console.log(r.broken, r.path.map((m) => (m === TICK ? m : m.type)).join(' > '))
  }, 60_000)

  it('a call nobody can end, and talk that goes round in circles, are found too', () => {
    const small: World = { ...ONE, from: [start({ ...base, now: at(600) })], clock: [600], moves: eventsFor(['x'], [MUM]) }
    const stuck = explore(small, (s, e) => (phaseOf(s, e) === 'message' ? { state: s, effects: [] } : step(s, e)), { stop: false })
    expect(stuck.exhausted).toBe(true)
    expect(trapped(stuck)).toBeGreaterThan(0)
    const circles = explore(small, on('asks', (s, e, r) => (phaseOf(s, e) === 'message' ? { state: s, effects: r.effects.filter((x) => x.type === 'say') } : r)), { stop: false })
    expect(circles.exhausted).toBe(true)
    expect(longestTalk(circles, small)).toBe(Infinity)
    const good = explore(small)
    expect(trapped(good)).toBe(0)
    expect(longestTalk(good, small)).toBeLessThan(20)
  })
})

it('an edit that changes the text but wrongly keeps the old yes is still stopped by mayDial', () => {
  const keeps = on('edit', (s, e, r) => (phaseOf(s, e) === 'approved' && askKey(askOf(r.state.calls[slot(e)]!.draft)) !== askKey(s.calls[slot(e)]!.approval!) ? { ...r, state: patch(r.state, slot(e), { phase: 'approved', approval: s.calls[slot(e)]!.approval }) } : r))
  const r = explore({ ...ONE, from: [start(base)], moves: [...eventsFor(['x'], [SHOP, EDITED]), TICK] }, keeps)
  expect(r.broken).toBeUndefined()
  expect(r.exhausted).toBe(true)
}, 60_000)

/** Those the smaller world can show: the others need an event or a contact that it leaves out. */
const SHOWN = MUTANTS.filter(([rule, name]) => ['I1', 'I4', 'I5', 'ONE', 'CAP', 'HOURS'].includes(rule) && !name.includes('edited'))
describe('treating the two slots as interchangeable hides no fault', () => {
  it.each(SHOWN)('%s: %s', (rule, _name, machine) => {
    const joined = explore(TWO_SMALL, machine), apart = explore(TWO_SMALL, machine, { sorted: false })
    expect([joined.broken?.split(':')[0], apart.broken]).toEqual([rule, joined.broken])
    expect(joined.path.length).toBe(apart.path.length)
  }, 60_000)
})
