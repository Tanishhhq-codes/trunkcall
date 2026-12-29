import { useEffect, useState } from 'react'

/** A reply that appears word by word. Screen readers get the whole of it at once. */
export function Typed({ text, onGrow }: { text: string; onGrow?: () => void }) {
  const words = text.split(/(?<=\s)/)
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? words.length : 1))
  useEffect(() => {
    if (n >= words.length) return
    const t = setTimeout(() => { setN(n + 1); onGrow?.() }, 32)
    return () => clearTimeout(t)
  }, [n])
  return n >= words.length ? <>{text}</> : <><span className="sr-only">{text}</span><span aria-hidden>{words.slice(0, n).join('')}</span></>
}
