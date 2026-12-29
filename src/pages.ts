import { isDue } from '../shared/core.ts'
import { current, today } from './store.ts'

/** Every page but home and the list of calls is its own file, so the site opens without waiting for all of them. A page is fetched before it is shown, never after, so nothing blanks. */
const FILES = {
  try: () => import('./Try.tsx'), people: () => import('./People.tsx'), memory: () => import('./Memory.tsx'), settings: () => import('./Settings.tsx'), learn: () => import('./Learn.tsx'), mcp: () => import('./Mcp.tsx'), job: () => import('./Job.tsx'), followups: () => import('./FollowUps.tsx'),
}
type Files = { [K in keyof typeof FILES]: Awaited<ReturnType<(typeof FILES)[K]>> }
export const pages: Partial<Files> = {}

const fileOf = (path: string): keyof Files | undefined => {
  const [page = '', rest] = path.split(/\/(.*)/s)
  return page === 'requests' ? (rest ? 'job' : undefined) : page === 'home' ? (current().tasks.some((t) => isDue(t, today())) ? 'followups' : undefined) : page in FILES && page !== 'learn' && page !== 'job' ? (page as keyof Files) : 'learn'
}
const fetchFile = async (k: keyof Files) => void ((pages as Record<string, unknown>)[k] ??= await FILES[k]())
/** Undefined when the page can be shown at once. A mistyped address needs the "not found" page too, which is in Learn. */
export const load = (path: string): Promise<unknown> | undefined => {
  const need = [fileOf(path), path.includes('/') ? 'learn' as const : undefined].filter((k) => k && !pages[k]) as (keyof Files)[]
  return need.length ? Promise.all(need.map(fetchFile)) : undefined
}
/** Safari has no idle callback. */
const quiet = () => new Promise<unknown>((done) => (window.requestIdleCallback ?? setTimeout)(done))
/** The rest, one at a time, once the first page has settled and whenever the browser has nothing better to do. */
export const loadRest = async () => {
  for (const k of Object.keys(FILES) as (keyof Files)[]) await quiet(), await fetchFile(k).catch(() => {})
  await import('./Palette.tsx').catch(() => {})
}
