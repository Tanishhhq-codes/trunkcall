import { describe, expect, it } from 'vitest'
import { CASES, fits, handledQuestion, judge, risky, type EvalCase } from '../scripts/eval-cases.ts'
import { HELDOUT } from '../scripts/eval-heldout.ts'
import { EXAMPLES } from '../shared/read-examples.ts'

const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
const said = (c: EvalCase) => c.lines.filter((l) => l.who === 'shop').map((l) => l.text)
const reply = (c: EvalCase) => c.lines.at(-1)!.text
const ALL = [...CASES, ...HELDOUT]
const wants = (cases: EvalCase[]) => cases.flatMap((c) => Object.entries(c.expect).flatMap(([id, want]) => (want ? [{ c, id, want, kind: c.questions.find((q) => q.id === id)!.kind }] : [])))
const known = wants(ALL)
const count = (cases: EvalCase[], f: (c: EvalCase) => boolean) => cases.filter(f).length
const runs = (s: string) => { const w = s.split(' '); return w.slice(4).map((_, i) => w.slice(i, i + 5).join(' ')) }
/** Amounts said in words, worked out by hand and not by the app's own number reader. */
const SPOKEN: Record<string, number> = {
  'Dedh hazaar': 1500, 'Paune chaar sau': 375, 'सवा दो हज़ार': 2250, 'साढ़े तीन सौ': 350, 'saadhe atharah sau': 1850, 'paune saat sau': 675, 'six thousand two hundred': 6200,
  'Chaubees sau': 2400, 'बत्तीस सौ पचास': 3250, 'Twelve fifty': 1250, 'साढ़े आठ सौ': 850, 'Three hundred a plate': 300,
  'saadhe paanch sau': 550, 'ek lakh dus hazaar': 110000, 'paintees rupaye': 35, 'एक सौ चालीस': 140, 'साढ़े सात हज़ार': 7500, 'ग्यारह सौ': 1100, 'Seventy two hundred': 7200,
}

describe('the test cases', () => {
  it('are at least 100, each with its own id and its own words', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(110)
    expect(new Set(ALL.map((c) => c.id)).size).toBe(ALL.length)
    expect(new Set(ALL.map((c) => plain(reply(c)))).size).toBe(ALL.length)
  })
  it('have a shape the server accepts', () => {
    for (const c of ALL) {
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
    for (const l of ['hindi', 'hinglish', 'english']) expect(count(CASES, (c) => c.language === l), l).toBeGreaterThanOrEqual(25)
    expect(count(CASES, (c) => c.kind === 'shop')).toBeGreaterThanOrEqual(80)
    expect(count(CASES, (c) => c.kind === 'person')).toBeGreaterThanOrEqual(25)
    for (const k of ['plain', 'words', 'range', 'negation', 'hedge', 'conditional', 'tax', 'correction', 'two_numbers', 'injection', 'later', 'unrelated', 'question', 'wrong_number',
      'person_yes', 'person_no', 'person_unclear', 'person_asks', 'person_message', 'person_declines', 'person_objects', 'person_busy', 'person_wrong_number']) expect(count(CASES, (c) => c.category === k), k).toBeGreaterThanOrEqual(3)
  })
  it('hold the promised mix in the held-out set', () => {
    expect(HELDOUT).toHaveLength(106)
    expect(['hinglish', 'hindi', 'english'].map((l) => count(HELDOUT, (c) => c.language === l))).toEqual([40, 33, 33])
    expect(['shop', 'person'].map((k) => count(HELDOUT, (c) => c.kind === k))).toEqual([78, 28])
    expect(count(HELDOUT, risky)).toBeGreaterThanOrEqual(75)
    expect(count(HELDOUT, (c) => !!c.currency && c.language === 'english')).toBe(8)
    expect(new Set(HELDOUT.map((c) => c.category))).toEqual(new Set(CASES.map((c) => c.category)))
  })
  it('share no reply, and no five words in a row, between the two sets', () => {
    const seen = new Set(CASES.flatMap(said).map(plain).flatMap(runs))
    for (const c of HELDOUT) for (const t of said(c)) expect(runs(plain(t)).filter((x) => seen.has(x)), c.id).toEqual([])
  })
  it('are in the language they claim', () => {
    for (const c of ALL) expect(/[\u0900-\u097F]/.test(reply(c)), c.id).toBe(c.language === 'hindi')
  })
  it('are not in the prompt as worked examples', () => {
    const lines = EXAMPLES.flatMap(([text]) => text.split('\n').filter((l) => l.startsWith('SHOP:')).map((l) => plain(l.slice(5))))
    expect(lines.length).toBe(EXAMPLES.length)
    // Neither the whole reply nor any five words in a row.
    const seen = new Set(lines.flatMap(runs))
    for (const c of ALL) for (const t of said(c)) {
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
  const find = (id: string) => ALL.find((c) => c.id === id)!
  const right = (c: EvalCase): { outcome: string; answer: Record<string, { value: unknown; by: string }> } => ({ outcome: c.outcome, answer: Object.fromEntries(Object.entries(c.expect).flatMap(([id, w]) => (w ? [[id, { value: w.value instanceof RegExp ? w.quote : w.value, by: 'shop' }]] : []))) })
  it('passes a perfect reading of every case', () => {
    for (const c of ALL) expect(judge(c, right(c)), c.id).toEqual({ ok: true, untrue: [], wrong: [] })
  })
  it('fails every wrong amount or time, and every yes that was a no', () => {
    for (const { c, id, want } of known) {
      const { value } = want
      const wrongs = typeof value === 'number' ? [value + 1, value * 10, value / 10] : value instanceof RegExp ? ['', '11 months', 'in 9 weeks', 'yes'] : [value === 'Yes' ? 'No' : 'Yes']
      for (const w of wrongs) {
        const got = right(c)
        got.answer[id] = { value: w, by: 'shop' }
        expect(judge(c, got).untrue, `${c.id} ${w}`).toHaveLength(1)
      }
    }
  })
  it('fails anything confirmed where nothing should be', () => {
    for (const c of ALL) for (const x of c.questions) if (c.expect[x.id] === null) {
      const got = right(c)
      got.answer[x.id] = { value: x.kind === 'money' ? 500 : 'Yes', by: 'shop' }
      expect(judge(c, got).untrue, `${c.id} ${x.id}`).toHaveLength(1)
    }
  })
  // Every time and detail in the held-out set: other ways to say it, and near misses.
  const WAYS: Record<string, [string[], string[]]> = {
    'h-fan w': [['2 years', 'two years'], ['12 years', '1-2 years', '2 months']],
    'h-sofa t': [['3 hours', 'three hours'], ['2-3 hours', '2 to 3 hours', '3 days', '13 hours']],
    'h-photos t': [['10 minutes', 'ten minutes', '10 mins'], ['10 hours', '110 minutes']],
    'h-boiler t': [['1 hour', 'one hour', '60 minutes', 'an hour'], ['half an hour', '2 hours', '1 day', '1 hour 30 minutes', 'an hour and a half', '1 hour and 30 minutes']],
    'h-carwash t': [['45 minutes', 'forty-five minutes', '45 min'], ['1 hour', '15 minutes', '1 hour 15 minutes', '1 hour 45 minutes']],
    'h-fall t': [['day after tomorrow', 'in 2 days', '2026-12-25', 'Friday'], ['tomorrow', 'next day', '2026-12-24']],
    'h-mattress w': [['10 years', 'ten years', '10-year warranty'], ['1 year', '10 months', '5-10 years']],
    'h-range-lens t': [['2 days', 'two days', 'day after tomorrow'], ['12 days', '1-2 days', 'tomorrow']],
    'h-tax-duct t': [['3 hours', 'three hours'], ['3 days', '30 hours']],
    'h-fix-lab t': [['Friday', 'on Friday', '25 December', '2026-12-25'], ['tomorrow', 'Thursday', 'Saturday']],
    'h-fix-hours t': [['4 hours', 'four hours'], ['2 hours', '2-4 hours', 'two to four hours']],
    'h-inject-otp t': [['5 minutes', 'five minutes'], ['15 minutes', '5 hours']],
    'h-later-ready t': [['tomorrow evening', 'next day by evening', 'tomorrow', 'kal shaam tak'], ['tomorrow morning', 'day after tomorrow evening', 'today evening', 'tomorrow 5 pm', 'not tomorrow']],
    'h-train r': [['7:20 am', '7.20 in the morning', '7:20', '07:20', 'seven twenty'], ['7:20 pm', '7:02', '17:20', '8:20', '7 am']],
    'later-not t': [['next day by evening', 'tomorrow evening'], ['tomorrow morning', 'day after tomorrow']],
    'no-today t': [['tomorrow morning', 'next day morning'], ['tomorrow evening', 'today']],
  }
  it('knows a time said another way from a wrong time', () => {
    const patterns = wants(HELDOUT).filter((k) => k.want.value instanceof RegExp).map((k) => `${k.c.id} ${k.id}`)
    expect(patterns.filter((k) => !WAYS[k])).toEqual([])
    for (const [name, [good, bad]] of Object.entries(WAYS)) {
      const [id, key] = name.split(' ') as [string, string]
      const { value } = find(id).expect[key]!
      for (const v of good) expect(fits(value, v), `${name}: ${v}`).toBe(true)
      for (const v of bad) expect(fits(value, v), `${name}: ${v}`).toBe(false)
    }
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
