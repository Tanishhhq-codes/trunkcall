import { beforeAll, describe, expect, it } from 'vitest'
import { isLive, step, type FlowEvent, type State } from '../shared/flow.ts'
import { explore, keyOf, longestTalk, TICK, trapped, TWO, TWO_SMALL, type Report } from './flow-explorer.ts'

describe('every reachable state: two call slots', () => {
  let r: Report
  // Far more time than it needs, so a busy machine does not fail it.
  beforeAll(() => { r = explore(TWO) }, 240_000)
  it('breaks no rule, and the search ends because nothing is left', () => {
    console.log(`flow, ${TWO.name}: ${r.states} states, ${r.transitions} transitions, longest talk ${longestTalk(r, TWO)} turns`)
    expect(r.broken, r.path.map((m) => (m === TICK ? m : m.type)).join(' > ')).toBeUndefined()
    expect(r.exhausted).toBe(true)
    expect(r.transitions).toBe(r.states * TWO.moves.length)
  }, 60_000)
  it('never traps a live call, and talk alone always reaches the end', () => {
    expect(trapped(r)).toBe(0)
    expect(longestTalk(r, TWO)).toBeLessThan(20)
  }, 60_000)
  // So the rule about one call per number is put to work.
  it('has both slots on the phone at once somewhere', () => expect(r.nodes.some(({ s }) => Object.values(s.calls).filter(isLive).length === 2)).toBe(true))
})
