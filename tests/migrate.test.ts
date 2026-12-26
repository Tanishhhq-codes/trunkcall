import { describe, expect, it } from 'vitest'
import { migrate } from '../src/migrate.ts'

const storage = (start: Record<string, string>) => {
  const kept = new Map(Object.entries(start))
  return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }
}

describe('saved data from before the rename', () => {
  it('is copied to the new keys, and the old copy stays', () => {
    const s = storage({ 'rova.v2': '{"jobs":[1]}', 'rova.reminded': '2026-12-26', 'rova.voice4': '1' })
    migrate(s)
    expect(Object.fromEntries(s.kept)).toMatchObject({ 'trunkcall.v2': '{"jobs":[1]}', 'trunkcall.reminded': '2026-12-26', 'trunkcall.voice4': '1', 'rova.v2': '{"jobs":[1]}' })
  })
  it('never overwrites what was saved since', () => {
    const s = storage({ 'rova.v2': 'old', 'trunkcall.v2': 'new' })
    migrate(s)
    expect(s.kept.get('trunkcall.v2')).toBe('new')
  })
})
