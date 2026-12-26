import { beforeEach, describe, expect, it, vi } from 'vitest'
import { briefing, callBackAt, clockTime, isDue, verify, type Found, type Line } from '../shared/core.ts'

// A browser small enough to run the real store and call queue.
const saved = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) })
vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('location', { hash: '' })
const fetched = vi.fn(async () => new Response('{}', { status: 500 }))
vi.stubGlobal('fetch', fetched)
const store = await import('../src/store.ts')
const { askAgain, finish } = await import('../src/caller.ts')

// Wednesday 23 December 2026, 11:30 in India.
const NOW = new Date('2026-12-23T06:00:00Z')
const said = (text: string): Line[] => [{ who: 'rova', text: 'Kal 9 baje?' }, { who: 'shop', text }]

describe('when to call back', () => {
  it.each([
    ['Abhi customer hai, ek ghante baad call karo.', '2026-12-23T12:30'],
    ['aadhe ghante mein phone karna', '2026-12-23T12:00'],
    ['dedh ghante baad', '2026-12-23T13:00'],
    ['1-2 ghante baad call karo', '2026-12-23T13:30'],
    ['20 minute baad', '2026-12-23T11:50'],
    ['call me in an hour', '2026-12-23T12:30'],
    ['Shaam ko 5 baje call karna', '2026-12-23T17:00'],
    ['saadhe paanch baje phone karo', '2026-12-23T17:30'],
    ['4:30 baje call karna', '2026-12-23T16:30'],
    ['Call after 4 pm', '2026-12-23T16:00'],
    ['call at 3 p.m. please', '2026-12-23T15:00'],
    ['shaam ko phone karna', '2026-12-23T17:00'],
    ['10 baje call karna', '2026-12-24T10:00'],
    ['kal subah 11 baje', '2026-12-24T11:00'],
    ['Call me tomorrow evening', '2026-12-24T17:00'],
    ['parso call karo', '2026-12-25T10:00'],
    ['do din baad call karna', '2026-12-25T10:00'],
    ['call me on Monday', '2026-12-28T10:00'],
    ['शाम को 5 बजे कॉल करना', '2026-12-23T17:00'],
    ['एक घंटे बाद फोन करो', '2026-12-23T12:30'],
    ['Maal kal aayega, shaam ko call karna', '2026-12-23T17:00'],
  ])('%s', (text, want) => expect(callBackAt(said(text), NOW)).toBe(`${want}:00+05:30`))
  it('moves a time outside calling hours to 10 am', () => {
    expect(callBackAt(said('raat 9 baje call karna'), NOW)).toBe('2026-12-24T10:00:00+05:30')
    expect(callBackAt(said('do ghante baad'), new Date('2026-12-23T13:30:00Z'))).toBe('2026-12-24T10:00:00+05:30')
  })
  it('does not make a time up', () => {
    for (const text of ['Abhi busy hoon, baad mein call karna', '5800 lagega, call karna']) expect(callBackAt(said(text), NOW), text).toBeNull()
  })
  it('hears "call at 5" as call later, though no word says busy', () => {
    const outcome = (text: string) => verify({ outcome: 'call_later' }, [], said(text)).outcome
    expect(outcome('5 baje call karna')).toBe('call_later')
    expect(outcome('Tum robot ho kya?')).toBe('answered')
  })
  it('is due at its minute, not from the morning', () => {
    const t = { done: false, due: '2026-12-23', at: '2026-12-23T17:00:00+05:30' }
    expect(isDue(t, '2026-12-23', Date.parse('2026-12-23T11:29:00Z'))).toBe(false)
    expect(isDue(t, '2026-12-23', Date.parse('2026-12-23T11:30:00Z'))).toBe(true)
    expect(isDue({ done: false, due: '2026-12-23' }, '2026-12-23')).toBe(true)
    expect(briefing({ jobs: [], tasks: [{ ...t, id: 't', title: 'x', who: 'me' }] }, '2026-12-23', NOW.getTime())).toBe('')
    expect([clockTime(t.at), clockTime('2026-12-23T09:05:00+05:30'), clockTime('2026-12-23T12:00:00+05:30')]).toEqual(['5:00 pm', '9:05 am', '12:00 pm'])
  })
})

describe('calling again', () => {
  const found = (outcome: Found['outcome']): Found => ({ answer: {}, outcome, promise: null, say: '', lang: 'hinglish' })
  const start = () => {
    const [a, b] = [store.newShop({ name: 'Verma', phone: '9810000001', status: 'calling' }), store.newShop({ name: 'Gupta', phone: '9810000002' })]
    const j = store.newJob({ what: '1TB SSD', shops: [a, b] })
    store.addJob(j)
    return { j, a, b }
  }
  const open = () => store.current().tasks.filter((t) => !t.done)
  const shops = () => store.current().jobs[0]!.shops
  beforeEach(() => (store.forgetAll(), fetched.mockClear()))

  it('saves the time, counted from the end of the call', () => {
    const { j, a } = start()
    finish(j, a, said('ek ghante baad call karo'), found('call_later'), { at: NOW.toISOString(), seconds: 60 })
    expect(open()).toMatchObject([{ title: 'Call Verma again about 1TB SSD', again: true, due: '2026-12-23', at: '2026-12-23T12:31:00+05:30' }])
  })
  it('opens the go-ahead for that shop alone and dials nothing', () => {
    const { j, a, b } = start()
    finish(j, a, said('ek ghante baad call karo'), found('call_later'), { at: NOW.toISOString() })
    askAgain(j.id, a.id)
    expect(shops().map((s) => [s.id, s.status, s.picked])).toEqual([[a.id, 'new', true], [b.id, 'new', false]])
    expect(fetched).not.toHaveBeenCalled()
    expect(open()).toHaveLength(1)
  })
  it('cannot restart a call that is already under way', () => {
    for (const status of ['queued', 'calling'] as const) {
      const { j, a } = start()
      store.editShop(j.id, a.id, { status })
      askAgain(j.id, a.id)
      expect(shops()[0]!.status).toBe(status)
    }
  })
  it('replaces the time when asked to wait again, and clears it once answered', () => {
    const { j, a } = start()
    finish(j, a, said('ek ghante baad call karo'), found('call_later'), { at: NOW.toISOString() })
    finish(j, a, said('kal subah 11 baje call karo'), found('call_later'), { at: NOW.toISOString() })
    expect(open().map((t) => t.at)).toEqual(['2026-12-24T11:00:00+05:30'])
    finish(j, a, said('5800'), found('answered'), { at: NOW.toISOString() })
    expect(open()).toEqual([])
  })
})
