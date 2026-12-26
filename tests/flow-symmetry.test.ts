import { describe, expect, it } from 'vitest'
import { step, type FlowEvent, type State } from '../shared/flow.ts'
import { explore, keyOf, TICK, TWO, TWO_SMALL } from './flow-explorer.ts'

describe('the two slots are interchangeable', () => {
  const other = (id: string) => (id === 'x' ? 'y' : 'x')
  /** The same state with the slots, and every name of a slot in it, changed over. */
  const flip = (s: State): State => ({ ...s, calls: Object.fromEntries(Object.entries(s.calls).map(([k, c]) => [other(k), { ...c, id: other(k), ...(c.approval && { approval: { ...c.approval, id: c.approval.id.replace(k, other(k)) } }) }])) })
  const turn = <T extends object>(e: T): T => ('call' in e ? { ...e, call: other(e.call as string) } : e)

  it('so a step looks the same with the slots changed over', () => {
    const { nodes } = explore(TWO_SMALL)
    /** The order in which slots were first used means nothing. */
    const plain = (s: State, effects: unknown[]) => JSON.stringify([{ ...s, calls: [s.calls.x, s.calls.y] }, effects])
    let tried = 0
    // Every event, on a spread of states.
    for (let i = 0; i < nodes.length; i += 23) for (const m of TWO.moves) {
      const { s } = nodes[i]!, e: FlowEvent = m === TICK ? { type: 'time', now: s.now + 60_000 } : m
      const a = step(s, e), b = step(flip(s), turn(e))
      if (plain(b.state, b.effects) !== plain(flip(a.state), a.effects.map(turn))) expect(b).toEqual({ state: flip(a.state), effects: a.effects.map(turn) })
      tried++
    }
    expect(tried).toBeGreaterThan(10_000)
  }, 60_000)

  it('and a search that keeps them apart finds the same states', () => {
    const joined = explore(TWO_SMALL), apart = explore(TWO_SMALL, step, { sorted: false })
    expect([joined.broken, joined.exhausted, apart.broken, apart.exhausted]).toEqual([undefined, true, undefined, true])
    expect(apart.states).toBeGreaterThan(joined.states)
    expect([...new Set(apart.nodes.map((n) => keyOf(n, TWO_SMALL.slots)))].sort((a, b) => a - b)).toEqual([...joined.keys()].sort((a, b) => a - b))
  }, 60_000)
})
