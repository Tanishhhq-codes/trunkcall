import { animate, motionValue } from 'motion'
import { useEffect, useRef } from 'react'
import { coil } from './coil.ts'

type Point = [number, number]
const REACH = 64
/**
 * The operator's cord. It springs from `from` to `to`, both CSS selectors inside the element around it. With reduced motion it is simply there.
 * With `onPlug` the plug can be picked up and dropped on anything marked data-drop. It is a shortcut: whatever it does must also have a button.
 */
export function Cord({ from, to, sag = 26, onPlug }: { from: string; to?: string; sag?: number; onPlug?: (id: string) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const place = useRef<{ x: ReturnType<typeof motionValue<number>>; y: ReturnType<typeof motionValue<number>>; set: boolean }>(null)
  place.current ??= { x: motionValue(0), y: motionValue(0), set: false }
  const plugged = useRef(onPlug)
  plugged.current = onPlug
  useEffect(() => {
    const el = svg.current!, box = el.parentElement!, { x, y } = place.current!
    const path = el.querySelector('path')!, plug = el.querySelector('g')!
    el.style.visibility = to ? 'visible' : 'hidden'
    if (!to) return void (place.current!.set = false)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const middle = (e: Element | null): Point | null => {
      if (!e) return null
      const a = box.getBoundingClientRect(), b = e.getBoundingClientRect()
      return [b.left - a.left + b.width / 2 - box.clientLeft, b.top - a.top + b.height / 2 - box.clientTop]
    }
    const start = () => middle(box.querySelector(from)), goal = () => middle(box.querySelector(to))
    const draw = () => {
      const s = start()
      if (!s) return
      path.setAttribute('d', coil(s, [x.get(), y.get()], sag, 6, 8))
      plug.setAttribute('transform', `translate(${x.get()} ${y.get()})`)
    }
    let moving: { stop(): void }[] = [], held = false
    const halt = () => (moving.forEach((m) => m.stop()), (moving = []))
    const settle = () => {
      const g = goal()
      if (held || !g) return
      halt()
      x.jump(g[0]), y.jump(g[1]), draw()
    }
    const spring = () => {
      const g = goal()
      if (!g) return
      if (still) return settle()
      halt()
      moving = ([[x, g[0]], [y, g[1]]] as const).map(([v, end]) => animate(v, end, { type: 'spring', stiffness: 210, damping: 20 }))
    }
    const off = [x.on('change', draw), y.on('change', draw)]
    if (!place.current!.set) {
      const s = start()
      if (s) x.jump(s[0]), y.jump(s[1])
      place.current!.set = true
    }
    spring()

    const at = (e: PointerEvent): Point => { const b = box.getBoundingClientRect(); return [e.clientX - b.left - box.clientLeft, e.clientY - b.top - box.clientTop] }
    const targets = () => [...box.querySelectorAll<HTMLElement>('[data-drop]')].map((t) => ({ t, far: Math.hypot(middle(t)![0] - x.get(), middle(t)![1] - y.get()) })).filter((d) => d.far < REACH).sort((a, b) => a.far - b.far)
    const mark = (on?: HTMLElement) => box.querySelectorAll('[data-drop]').forEach((t) => t.classList.toggle('is-near', t === on))
    const down = (e: PointerEvent) => { if (!plugged.current) return; held = true; halt(); plug.setPointerCapture(e.pointerId); e.preventDefault() }
    const move = (e: PointerEvent) => { if (!held) return; const [px, py] = at(e); x.jump(px), y.jump(py), draw(), mark(targets()[0]?.t) }
    const up = () => {
      if (!held) return
      held = false
      const hit = targets()[0]?.t
      mark()
      if (hit) plugged.current?.(hit.dataset.drop!)
      spring()
    }
    plug.addEventListener('pointerdown', down)
    plug.addEventListener('pointermove', move)
    plug.addEventListener('pointerup', up)
    plug.addEventListener('pointercancel', up)
    // The first report comes at once and would cut the spring short.
    let first = true
    const size = new ResizeObserver(() => (first ? (first = false) : settle()))
    size.observe(box)
    return () => {
      halt(), off.forEach((f) => f()), size.disconnect()
      plug.removeEventListener('pointerdown', down), plug.removeEventListener('pointermove', move)
      plug.removeEventListener('pointerup', up), plug.removeEventListener('pointercancel', up)
    }
  }, [from, to, sag])
  return <svg ref={svg} className={`tc-cord ${onPlug ? 'is-loose' : ''}`} aria-hidden><path /><g><circle className="tc-grab" r="26" /><circle r="11" /><circle className="tc-pin" r="4.500" /></g></svg>
}
