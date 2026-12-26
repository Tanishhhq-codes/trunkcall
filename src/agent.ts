import type { Plan } from '../shared/core.ts'
import type { Message } from '../shared/person.ts'
import { addJob, addMessage, addTask, id, ask, current, newJob, newShop, today } from './store.ts'
import { post } from './voice.ts'

/** One instruction in, one AI call. Returns the page to open. */
export async function instruct(text: string): Promise<string> {
  const { job, tasks, search, message, currency } = await post<Plan & { currency?: string; search: string; message?: Pick<Message, 'to' | 'text' | 'kind' | 'answer'> | null }>('plan', { text, currency: current().settings.currency, today: today(), notes: current().memories.slice(0, 12).map((m) => m.text) })
  for (const t of tasks) addTask(t)
  if (message && !message.text) throw new Error(`What should I tell ${message.to}? Say it in one line, such as “Tell ${message.to} I’ll be late”.`)
  if (message) {
    const m: Message = { ...message, id: id(), createdAt: new Date().toISOString(), status: 'new', lines: [] }
    addMessage(m)
    return `people/${m.id}`
  }
  if (job) {
    const { business, ...rest } = job
    const j = newJob({ ...rest, ...(currency && { currency }), search: business && !business.phone ? business.name : search, place: job.place || (business?.phone ? '' : current().settings.place), questions: ask(job.questions), shops: business?.phone ? [newShop(business)] : [] })
    addJob(j)
    return `requests/${j.id}`
  }
  if (tasks.length) return 'followups'
  throw new Error('I could not find anything to ask or remember there. Try “1TB SSD under 6,000” or “dentist appointment tomorrow”.')
}
