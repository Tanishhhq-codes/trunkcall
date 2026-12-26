import { coil } from './coil.ts'

const CORD = coil([2, 12], [46, 12], 5, 3.4, 5.5)

/** "trunk" and "call", joined by a coiled cord. The plug goes into its socket while a call is connected. */
export function Logo({ connected = false, className = '' }: { connected?: boolean; className?: string }) {
  return (
    <span className={`tc-logo ${connected ? 'is-connected' : ''} ${className}`}>
      <span>trunk</span>
      <svg viewBox="0 0 68 24" aria-hidden>
        <circle cx="62" cy="12" r="4.5" className="tc-logo-socket" />
        <g className="tc-logo-plug">
          <path d={CORD} />
          <rect x="45" y="8.5" width="7" height="7" rx="1.5" />
          <rect x="52" y="10.5" width="4" height="3" />
        </g>
      </svg>
      <span>call</span>
    </span>
  )
}
