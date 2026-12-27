import { useSyncExternalStore } from 'react'
import { migrate, OLD_KEYS } from './migrate.ts'
import type { Contact, Message } from '../shared/person.ts'
import { currencyFor } from '../shared/money.ts'
import { BASICS, isDate, type Data, type Job, type Question, type Settings, type Shop, type Task } from '../shared/core.ts'

/** Everything trunkcall remembers lives in this browser. */
const KEY = 'trunkcall.v2'
/** Where the clock says you are. It only sets first guesses: your currency, and the language calls start in. */
export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
const home = currencyFor(zone)
const EMPTY: Data = {
  jobs: [], tasks: [], memories: [], log: [], contacts: [], messages: [],
  settings: { mode: 'dark', name: '', mine: '', lang: home === 'INR' ? 'hinglish' : 'en', tongue: '', currency: home, voice: 'sarvam', speaker: 'simran', place: '', keepTranscripts: true, notify: false, code: '' },
}
export const id = () => Math.random().toString(36).slice(2, 10)
export const ask = (qs: Omit<Question, 'id'>[]): Question[] => qs.map((q) => ({ ...q, id: id() }))

/** Carries price checks and tasks over from the first version. The old copy is left where it is. */
function older(): Partial<Data> {
  const old = JSON.parse(localStorage.getItem('trunkcall.v1') ?? '{}')
  const kinds = { price: BASICS[0]!, availability: BASICS[1]!, warranty: { label: 'Warranty', kind: 'text' as const, hi: 'warranty kitni milegi', en: 'what the warranty is' } }
  return {
    tasks: Array.isArray(old.tasks) ? old.tasks.map((t: any) => ({ id: t.id, title: t.title, who: t.who, due: isDate(t.due) ? t.due : null, done: !!t.done, from: t.from })) : [],
    jobs: (Array.isArray(old.enquiries) ? old.enquiries : []).filter((e: any) => !e.sample).map((e: any): Job => ({
      id: e.id, what: e.item, search: '', place: '', budget: e.budget, count: 3, createdAt: e.createdAt, chosen: e.chosen,
      questions: (['price', 'availability', 'warranty'] as const).filter((f) => e.ask.includes(f)).map((f) => ({ ...kinds[f], id: f })),
      shops: e.shops.map((s: any): Shop => ({
        id: s.id, name: s.name, phone: s.phone, picked: true, status: s.done ? 'answered' : 'new', lines: s.lines, at: s.done ? e.createdAt : undefined, mode: 'practice',
        answer: Object.fromEntries(Object.entries(s.answer).filter(([k]) => k in kinds).map(([k, f]: [string, any]) => [k, { ...f, value: k === 'availability' ? (f.value === 'yes' ? 'Yes' : 'No') : f.value }])),
      })),
    })),
  }
}
function load(): Data {
  try {
    migrate(localStorage)
    const saved = localStorage.getItem(KEY)
    const d = saved ? JSON.parse(saved) : older()
    // The robot-sounding device voice used to be the default. Move people to Bulbul once; a later choice is kept.
    if (d.settings?.voice === 'device' && !localStorage.getItem('trunkcall.voice4')) d.settings.voice = 'sarvam'
    localStorage.setItem('trunkcall.voice4', '1')
    // Simran became the usual voice. Kabir was only ever the default, so move people once; a later choice is kept.
    if (d.settings?.speaker === 'kabir' && !localStorage.getItem('trunkcall.simran')) d.settings.speaker = 'simran'
    localStorage.setItem('trunkcall.simran', '1')
    return { ...EMPTY, ...d, settings: { ...EMPTY.settings, ...d.settings } }
  } catch {
    return EMPTY
  }
}
let data = load()
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
// Two open tabs must agree on which calls were already made.
addEventListener('storage', (e) => e.key === KEY && ((data = load()), tell()))

export function update(change: (d: Data) => Data) {
  data = change(data)
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {}
  tell()
}
export const useData = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => data)
export const current = () => data
const now = () => new Date().toISOString()
export const today = () => new Date().toLocaleDateString('en-CA')

export const newShop = (s: Partial<Shop> & { name: string }): Shop => ({ id: id(), phone: '', picked: true, status: 'new', lines: [], answer: {}, ...s })
export const newJob = (j: Partial<Job> & { what: string }): Job => ({ id: id(), search: '', place: '', budget: null, count: 3, questions: ask(BASICS), shops: [], createdAt: now(), currency: data.settings.currency, ...j })
export const addJob = (j: Job) => update((d) => ({ ...d, jobs: [j, ...d.jobs] }))
export const editJob = (jid: string, change: Partial<Job> | ((j: Job) => Partial<Job>)) => update((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === jid ? { ...j, ...(typeof change === 'function' ? change(j) : change) } : j)) }))
export const editShop = (jid: string, sid: string, change: Partial<Shop>) => editJob(jid, (j) => ({ shops: j.shops.map((s) => (s.id === sid ? { ...s, ...change } : s)) }))
export const removeJob = (jid: string) => update((d) => ({ ...d, jobs: d.jobs.filter((j) => j.id !== jid), tasks: d.tasks.filter((t) => t.from !== jid) }))

export const addMessage = (m: Message) => update((d) => ({ ...d, messages: [m, ...d.messages] }))
export const editMessage = (mid: string, m: Partial<Message>) => update((d) => ({ ...d, messages: d.messages.map((x) => (x.id === mid ? { ...x, ...m } : x)) }))
export const removeMessage = (mid: string) => update((d) => ({ ...d, messages: d.messages.filter((m) => m.id !== mid) }))
export const saveContact = (c: Contact) => update((d) => ({ ...d, contacts: [...d.contacts.filter((x) => x.id !== c.id), c].sort((a, b) => a.name.localeCompare(b.name)) }))
export const removeContact = (cid: string) => update((d) => ({ ...d, contacts: d.contacts.filter((c) => c.id !== cid) }))

export const addTask = (t: Omit<Task, 'id' | 'done'>) => update((d) => (d.tasks.some((x) => !x.done && x.from && x.from === t.from && x.title === t.title) ? d : { ...d, tasks: [{ ...t, id: id(), done: false }, ...d.tasks] }))
/** One open call-back per shop: a new time replaces the old one, and a finished call clears it. */
export const setCallBack = (jid: string, sid: string, next?: { title: string; due: string; at?: string }) => {
  update((d) => ({ ...d, tasks: next ? d.tasks.filter((t) => t.done || !t.again || t.from !== jid || t.shop !== sid) : d.tasks.map((t) => (t.again && t.from === jid && t.shop === sid ? { ...t, done: true } : t)) }))
  if (next) addTask({ ...next, who: 'me', from: jid, shop: sid, again: true })
}
export const editTask = (tid: string, t: Partial<Task>) => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === tid ? { ...x, ...t } : x)) }))
export const removeTask = (tid: string) => update((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== tid) }))
export const remember = (text: string) => update((d) => ({ ...d, memories: [{ id: id(), text, at: now() }, ...d.memories] }))
/** What you approved, newest first. */
export const note = (text: string) => update((d) => ({ ...d, log: [{ at: now(), text }, ...d.log].slice(0, 200) }))
export const setSettings = (s: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...s } }))
export const clear = (key: Exclude<keyof Data, 'settings'>) => update((d) => ({ ...d, [key]: [] }))
export const forgetAll = () => {
  for (const k of ['trunkcall.v1', 'trunkcall.reminded', ...OLD_KEYS]) localStorage.removeItem(k)
  update(() => EMPTY)
}
