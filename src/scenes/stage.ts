import { useEffect, useRef } from 'react'

export interface Pointer { x: number; y: number; on: boolean }
/** One drawing on the page: sizes the canvas, follows the pointer, and rests when it is off screen, in a hidden tab, or when motion is unwelcome. */
export function useScene(make: (c: HTMLCanvasElement, w: number, h: number, dpr: number) => (t: number, dt: number, p: Pointer) => void, maxDpr = 2) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const p: Pointer = { x: -999, y: -999, on: false }
    let draw: ReturnType<typeof make> | undefined, raf = 0, last = 0, seen = false, size = ''
    const loop = (now: number) => {
      raf = 0
      draw?.(now / 1000, Math.min(0.05, (now - last) / 1000), p)
      last = now
      wake()
    }
    const wake = () => { if (!raf && seen && draw && !document.hidden && !still.matches) raf = requestAnimationFrame(loop) }
    const fit = () => {
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, maxDpr)
      if (!w || !h || size === `${w}x${h}`) return
      size = `${w}x${h}`
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
      draw = make(c, w, h, dpr)
      draw(4, 0, p)
      wake()
    }
    const move = (e: PointerEvent) => {
      const b = c.getBoundingClientRect()
      p.x = e.clientX - b.left
      p.y = e.clientY - b.top
      p.on = p.y > -60 && p.y < b.height + 60
    }
    const out = () => (p.on = false)
    const sizes = new ResizeObserver(fit), sight = new IntersectionObserver(([e]) => ((seen = e!.isIntersecting), wake()))
    sizes.observe(c)
    sight.observe(c)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', out)
    document.addEventListener('visibilitychange', wake)
    return () => {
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
/** The same "random" numbers every time, so a scene is composed once and stays that way. */
export const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return [c, c.getContext('2d')!] as const
}
/** Out of focus, in every browser: shrink it, then let the smoothing do the work. */
export function soften(src: HTMLCanvasElement, by: number) {
  let c = src
  for (let k = by; k > 1; k /= 2) {
    const [s, g] = sheet(c.width / Math.min(2, k), c.height / Math.min(2, k))
    g.imageSmoothingQuality = 'high'
    g.drawImage(c, 0, 0, s.width, s.height)
    c = s
  }
  return c
}
