import { useEffect, useRef } from 'react'

export interface Pointer { x: number; y: number; on: boolean }
/** One drawing on the page: sizes the canvas, follows the pointer, and rests when it is off screen, in a hidden tab, or when motion is unwelcome. */
export function useScene<T = void>(make: (c: HTMLCanvasElement, w: number, h: number, dpr: number, ready: T) => (t: number, dt: number, p: Pointer) => void, maxDpr = 2, /** Fetches what the drawing needs first. */ prepare?: (w: number, h: number, dpr: number) => Promise<T>) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let gone = false
    const p: Pointer = { x: -999, y: -999, on: false }
    let draw: ReturnType<typeof make> | undefined, raf = 0, last = 0, seen = false, size = '', cost = 0, later = 0
    const loop = (now: number) => {
      raf = 0
      // Fast screens ask 120 times a second or more. Every second one is enough, and costs half.
      if (now - last < 10) return wake()
      draw?.(now / 1000, Math.min(0.05, (now - last) / 1000), p)
      last = now
      wake()
    }
    const wake = () => { if (!raf && seen && draw && !document.hidden && !still.matches) raf = requestAnimationFrame(loop) }
    const build = async () => {
      clearTimeout(later)
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, maxDpr)
      if (!w || !h || size === `${w}x${h}`) return
      const mine = (size = `${w}x${h}`), ready = await (prepare?.(w, h, dpr) as Promise<T>)
      if (gone || size !== mine) return
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
      const from = performance.now()
      draw = make(c, w, h, dpr, ready)
      draw(4, 0, p)
      cost = performance.now() - from
      wake()
    }
    /** What is on screen is drawn at once. What is not waits for a quiet moment, and a costly drawing waits until resizing stops. */
    const fit = () => {
      clearTimeout(later)
      if (draw) return cost > 12 ? void (later = window.setTimeout(build, 150)) : build()
      const b = c.getBoundingClientRect()
      if (b.top < innerHeight && b.bottom > 0) build()
      else later = window.setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => !gone && !draw && build()), 1200)
    }
    const move = (e: PointerEvent) => {
      if (!seen) return
      const b = c.getBoundingClientRect()
      p.x = e.clientX - b.left
      p.y = e.clientY - b.top
      p.on = p.y > -60 && p.y < b.height + 60
    }
    const out = () => (p.on = false)
    const sizes = new ResizeObserver(fit), sight = new IntersectionObserver(([e]) => {
      seen = e!.isIntersecting
      if (!seen) p.on = false
      else if (!draw) build()
      wake()
    })
    sizes.observe(c)
    sight.observe(c)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', out)
    document.addEventListener('visibilitychange', wake)
    return () => {
      gone = true
      clearTimeout(later)
      cancelAnimationFrame(raf)
      draw = undefined
      sizes.disconnect()
      sight.disconnect()
      removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', out)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])
  return ref
}
export { dice, sheet, soften } from './draw.ts'
