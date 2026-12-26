import { motion, useReducedMotion } from 'motion/react'

/** A rubber stamp. PAKKA only when shared/core.ts found the shop's own words for it; anything less is MAYBE. */
export function Stamp({ sure, fresh }: { sure: boolean; fresh?: boolean }) {
  const still = useReducedMotion()
  return (
    <motion.span className={`tc-stamp ${sure ? 'is-pakka' : ''}`} role="img" aria-label={sure ? 'Pakka: confirmed in the shop’s words' : 'Maybe: not confirmed'}
      initial={fresh && !still ? { opacity: 0, scale: 2.6, rotate: 10 } : false} animate={{ opacity: 1, scale: 1, rotate: -5 }}
      transition={{ type: 'spring', stiffness: 520, damping: 24, delay: 0.35, opacity: { duration: 0.08, delay: 0.35 } }}>{sure ? 'PAKKA' : 'MAYBE'}</motion.span>
  )
}
/** Text that arrives a letter at a time, as from a typewriter. */
export function Typed({ text, on }: { text: string; on?: boolean }) {
  const still = useReducedMotion()
  if (!on || still) return <>{text}</>
  return <>{[...text].map((c, i) => <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.01, delay: i * 0.045 }}>{c}</motion.span>)}</>
}
/** The slightly rough edge of ink on paper. On the page once. */
export const InkFilter = () => (
  <svg width="0" height="0" className="absolute" aria-hidden>
    <filter id="tc-ink"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4" result="rough" /><feDisplacementMap in="SourceGraphic" in2="rough" scale="1.6" /></filter>
    {/* Cheap matchbox printing: a wavering edge, and specks where the ink did not take. */}
    <filter id="tc-print" x="-2%" y="-2%" width="104%" height="104%">
      <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="7" result="wave" />
      <feDisplacementMap in="SourceGraphic" in2="wave" scale="3" result="edge" />
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="11" />
      <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -13 9.400" result="ink" />
      <feComposite in="edge" in2="ink" operator="in" />
    </filter>
  </svg>
)
