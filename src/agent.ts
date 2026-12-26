import type { Plan } from '../shared/core.ts'
import { addJob, addTask, ask, current, newJob, newShop, today } from './store.ts'
import { post } from './voice.ts'

/** One instruction in, one AI call. Returns the page to open. */
export async function instruct(text: string): Promise<string> {
  const { job, tasks, search } = await post<Plan & { search: string }>('plan', { text, today: today(), notes: current().memories.slice(0, 12).map((m) => m.text) })
  for (const t of tasks) addTask(t)
  if (job) {
    const { business, ...rest } = job
    const j = newJob({ ...rest, search, place: job.place || (business ? '' : current().settings.place), questions: ask(job.questions), shops: business ? [newShop(business)] : [] })
    addJob(j)
    return `requests/${j.id}`
  }
  if (tasks.length) return 'followups'
  throw new Error('I could not find anything to ask or remember there. Try “1TB SSD under 6,000” or “dentist appointment tomorrow”.')
}
