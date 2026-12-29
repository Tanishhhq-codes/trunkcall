/** The page's few movements, in one place: words that rise into view one after another, and values that follow the scroll. */
import { Fragment, useEffect, useRef, type CSSProperties, type RefObject } from 'react'

let sight: IntersectionObserver | undefined
const seen = (el: Element) => (sight ??= new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) e.target.classList.add('is-in'), sight!.unobserve(e.target) }, { rootMargin: '0px 0px -12% 0px' })).observe(el)

/** Anything inside with `h-up` arrives in turn once this is on screen. */
export function useRise<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current!
    el.querySelectorAll<HTMLElement>('.h-up').forEach((x, i) => x.style.setProperty('--i', `${i}`))
    seen(el)
    return () => sight?.unobserve(el)
  }, [])
  return ref
}

/** A heading whose words rise out of the line they stand on. Screen readers get it whole. */
export function Rise({ as: As = 'h2', lines, className = '', id }: { as?: 'h1' | 'h2' | 'p'; lines: string[]; className?: string; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => { const el = ref.current!; seen(el); return () => sight?.unobserve(el) }, [])
  let n = 0
  return (
    <As id={id} ref={ref} className={`h-rise ${className}`}>
      <span className="sr-only">{lines.join(' ')}</span>
      <span aria-hidden>{lines.map((l, i) => <span key={i} className="h-line">{l.split(' ').map((w, j) => <Fragment key={j}><span className="h-word"><span style={{ '--i': n++ } as CSSProperties}>{w}</span></span>{' '}</Fragment>)}</span>)}</span>
    </As>
  )
}

/** Runs once a frame while the page scrolls. */
export function onScroll(run: () => void) {
  let raf = 0
  const ask = () => { raf ||= requestAnimationFrame(() => ((raf = 0), run())) }
  addEventListener('scroll', ask, { passive: true })
  addEventListener('resize', ask)
  ask()
  return () => (cancelAnimationFrame(raf), removeEventListener('scroll', ask), removeEventListener('resize', ask))
}

/** How far a tall section has been scrolled through, from 0 to 1. */
export const through = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return Math.min(1, Math.max(0, -b.top / Math.max(1, b.height - innerHeight))) }

/** A button that leans a little towards the pointer. */
export function useLean(ref: RefObject<HTMLElement | null>, far = 0.28) {
  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return
    const move = (e: PointerEvent) => { const b = el.getBoundingClientRect(); el.style.translate = `${(e.clientX - b.left - b.width / 2) * far}px ${(e.clientY - b.top - b.height / 2) * far}px` }
    const back = () => (el.style.translate = '')
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', back)
    return () => (el.removeEventListener('pointermove', move), el.removeEventListener('pointerleave', back))
  }, [])
}
