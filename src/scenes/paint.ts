/** Asks the background thread for a drawing, and keeps it for the next time. */
import { elephant, flowers } from './art.ts'
import Painter from './painter.ts?worker'

const JOBS = { flowers, elephant }
type Made<K extends keyof typeof JOBS> = ReturnType<(typeof JOBS)[K]>
const kept = new Map<string, Promise<unknown>>(), waiting = new Map<number, (made: unknown) => void>()
let worker: Worker | undefined, last = 0
const ask = (job: string, n: number) => new Promise<unknown>((done, fail) => {
  if (!worker) {
    worker = new Painter()
    worker.onmessage = ({ data }) => (waiting.get(data.id)?.(data.made), waiting.delete(data.id))
  }
  worker.addEventListener('error', () => ((worker = undefined), fail()), { once: true })
  waiting.set(++last, done)
  worker.postMessage({ id: last, job, n })
})
export function paint<K extends keyof typeof JOBS>(job: K, n: number): Promise<Made<K>> {
  const key = `${job} ${n}`
  // Where background threads cannot draw, the page does it itself.
  if (!kept.has(key)) kept.set(key, ask(job, n).catch(() => JOBS[job](n)))
  return kept.get(key) as Promise<Made<K>>
}
