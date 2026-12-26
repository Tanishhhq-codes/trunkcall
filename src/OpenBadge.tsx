import { useHealth } from './health.ts'

/** Says plainly whether a visitor can ring a real phone right now. */
export function OpenBadge() {
  const h = useHealth()
  if (!h) return null
  const open = !!h.public?.open
  return <p className={`tc-open ${open ? 'is-open' : ''}`} role="status"><i aria-hidden />{open ? 'Public calling is open' : 'Public calling is closed. Practice calls work.'}</p>
}
