/** The background thread that makes the slow drawings. */
import { elephant, flowers } from './art.ts'

onmessage = ({ data: { id, job, n } }: MessageEvent<{ id: number; job: 'flowers' | 'elephant'; n: number }>) => {
  const made = job === 'flowers' ? flowers(n) : elephant(n)
  ;(postMessage as (m: unknown, t: Transferable[]) => void)({ id, made }, job === 'flowers' ? (made as ImageBitmap[]) : [])
}
