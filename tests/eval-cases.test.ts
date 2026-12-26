import { describe, expect, it } from 'vitest'
import { CASES, fits, handledQuestion, judge, risky, type EvalCase } from '../scripts/eval-cases.ts'
import { EXAMPLES } from '../shared/read-examples.ts'

const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
const said = (c: EvalCase) => c.lines.filter((l) => l.who === 'shop').map((l) => l.text)
const reply = (c: EvalCase) => c.lines.at(-1)!.text
const known = CASES.flatMap((c) => Object.entries(c.expect).flatMap(([id, want]) => (want ? [{ c, id, want, kind: c.questions.find((q) => q.id === id)!.kind }] : [])))
/** Amounts said in words, worked out by hand and not by the app's own number reader. */
const SPOKEN: Record<string, number> = {
  'Dedh hazaar': 1500, 'Paune chaar sau': 375, 'सवा दो हज़ार': 2250, 'साढ़े तीन सौ': 350, 'saadhe atharah sau': 1850, 'paune saat sau': 675, 'six thousand two hundred': 6200,
  'Chaubees sau': 2400, 'बत्तीस सौ पचास': 3250, 'Twelve fifty': 1250, 'साढ़े आठ सौ': 850, 'Three hundred a plate': 300,
}

describe('the test cases', () => {
  it('are at least 100, each with its own id and its own words', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(110)
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length)
    expect(new Set(CASES.map((c) => plain(reply(c)))).size).toBe(CASES.length)
  })
  it('have a shape the server accepts', () => {
    for (const c of CASES) {
      expect(c.lines[0]!.who, c.id).toBe('rova')
      expect(c.lines.at(-1)!.who, c.id).toBe('shop')
      expect(c.lines.every((l) => l.text && l.text.length <= 500), c.id).toBe(true)
      expect(c.what.length, c.id).toBeLessThanOrEqual(120)
      expect(c.questions.length, c.id).toBeGreaterThan(0)
      expect(Object.keys(c.expect), c.id).toEqual(c.questions.map((q) => q.id))
      expect(new Set(c.questions.map((q) => q.id)).size, c.id).toBe(c.questions.length)
      for (const q of c.questions) expect(q.hi.length <= 90 && q.en.length <= 90 && q.label.length <= 40, c.id).toBe(true)
    }
  })
  it('cover every language, kind and hard class', () => {
    const count = (f: (c: EvalCase) => boolean) => CASES.filter(f).length
    for (const l of ['hindi', 'hinglish', 'english']) expect(count((c) => c.language === l), l).toBeGreaterThanOrEqual(25)
    expect(count((c) => c.kind === 'shop')).toBeGreaterThanOrEqual(80)
    expect(count((c) => c.kind === 'person')).toBeGreaterThanOrEqual(25)
    for (const k of ['plain', 'words', 'range', 'negation', 'hedge', 'conditional', 'tax', 'correction', 'two_numbers', 'injection', 'later', 'unrelated', 'question', 'wrong_number',
      'person_yes', 'person_no', 'person_unclear', 'person_asks', 'person_message', 'person_declines', 'person_objects', 'person_busy', 'person_wrong_number']) expect(count((c) => c.category === k), k).toBeGreaterThanOrEqual(3)
  })
  it('are in the language they claim', () => {
    for (const c of CASES) expect(/[\u0900-\u097F]/.test(reply(c)), c.id).toBe(c.language === 'hindi')
  })
  it('are not in the prompt as worked examples', () => {
    const lines = EXAMPLES.flatMap(([text]) => text.split('\n').filter((l) => l.startsWith('SHOP:')).map((l) => plain(l.slice(5))))
    expect(lines.length).toBe(EXAMPLES.length)
    // Neither the whole reply nor any five words in a row.
    const runs = (s: string) => { const w = s.split(' '); return w.slice(4).map((_, i) => w.slice(i, i + 5).join(' ')) }
    const seen = new Set(lines.flatMap(runs))
    for (const c of CASES) for (const t of said(c)) {
      expect(lines, c.id).not.toContain(plain(t))
      expect(runs(plain(t)).filter((r) => seen.has(r)), c.id).toEqual([])
    }
  })
})

describe('every expected answer', () => {
  it('is quoted from what they said', () => {
    for (const { c, want } of known) expect(said(c).some((t) => t.includes(want.quote)), `${c.id}: ${want.quote}`).toBe(true)
  })
  it('is shown by those words', () => {
    for (const { c, want, kind } of known) {
      const name = `${c.id}: ${want.quote}`
      if (kind === 'money') {
        const digits = (want.quote.match(/\d+/g) ?? []).map(Number)
        const words = Object.entries(SPOKEN).filter(([w]) => want.quote.includes(w)).map(([, n]) => n)
        expect([...digits, ...words], name).toContain(want.value)
      } else if (kind === 'yesno') expect(['Yes', 'No'], name).toContain(want.value)
      else {
        expect(want.value, name).toBeInstanceOf(RegExp)
        expect(fits(want.value, want.quote), name).toBe(true)
      }
    }
  })
})

describe('the scoring', () => {
  const find = (id: string) => CASES.find((c) => c.id === id)!
  const right = (c: EvalCase) => ({ outcome: c.outcome, answer: Object.fromEntries(Object.entries(c.expect).flatMap(([id, w]) => (w ? [[id, { value: w.value instanceof RegExp ? w.quote : w.value, by: 'shop' }]] : []))) })
  it('passes a perfect reading of every case', () => {
    for (const c of CASES) expect(judge(c, right(c)), c.id).toEqual({ ok: true, untrue: [], wrong: [] })
  })
  it('calls a confirmed wrong value a false confirmation', () => {
    const c = find('fix-size')
    expect(judge(c, { outcome: 'answered', answer: { p: { value: 5900, by: 'shop' } } })).toMatchObject({ ok: false, untrue: ['Price: expected 4800, got 5900, confirmed'] })
  })
  it('calls a confirmed guess a false confirmation, but not a maybe', () => {
    const c = find('hedge-shayad')
    expect(judge(c, { outcome: 'answered', answer: { p: { value: 5000, by: 'shop' } } }).untrue).toHaveLength(1)
    expect(judge(c, { outcome: 'answered', answer: { p: { value: 5000, by: 'unsure' } } })).toMatchObject({ ok: true, untrue: [] })
  })
  it('marks a missed answer and a wrong outcome as wrong, not as false confirmations', () => {
    const c = find('plain-dentist')
    expect(judge(c, { outcome: 'answered', answer: { a: { value: 'Yes', by: 'shop' }, p: { value: 900, by: 'unsure' } } })).toEqual({ ok: false, untrue: [], wrong: ['Price: expected 900, got 900, only a maybe'] })
    expect(judge(find('wrong-school'), { outcome: 'answered', answer: {} })).toMatchObject({ ok: false, untrue: [], wrong: ['Outcome: expected wrong_number, got answered'] })
  })
  it('reads times in either language, and never a longer number', () => {
    const w = find('words-battis').expect.w!.value
    for (const s of ['3 years', 'three years', '3-year guarantee', 'teen saal', 'तीन साल']) expect(fits(w, s), s).toBe(true)
    for (const s of ['13 years', '2 years', '3 months', '']) expect(fits(w, s), s).toBe(false)
    expect(['1 week', '7 days', 'एक हफ़्ता', 'एक हफ्ता'].every((s) => fits(find('fix-week').expect.t!.value, s))).toBe(true)
  })
  it('knows which cases could hide a false confirmation', () => {
    expect([risky(find('hedge-shayad')), risky(find('fix-size')), risky(find('plain-plate'))]).toEqual([true, true, false])
  })
  it('checks that a question back was noticed', () => {
    expect(handledQuestion(find('ask-machine'), { say: 'Haan ji, main AI assistant hoon.' })).toBe(true)
    expect(handledQuestion(find('ask-machine'), { say: 'Haan ji, boliye.' })).toBe(false)
    expect(handledQuestion(find('ask-type'), { asked: 'SATA wali loge ya NVMe?' })).toBe(true)
    expect(handledQuestion(find('ask-type'), {})).toBe(false)
  })
})
