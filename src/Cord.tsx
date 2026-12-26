import { useEffect, useRef } from 'react'
import { mic } from './voice.ts'

/** How far down a hanging loop is, 0 to 1. Straight sides and a round bottom, so it goes around a phone and not across it. */
const loop = (u: number) => Math.max(0, 1 - Math.abs(2 * u - 1) ** 5) ** 0.2

/** A coiled phone cord. It hangs, it can be plucked with the pointer, and it shakes when someone speaks. `cradle` hangs it as a deep loop that holds what is inside. */
export function Cord({ energy = 0, sag = 0.5, className = 'h-56', cradle = false }: { energy?: number; sag?: number; className?: string; cradle?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const want = useRef({ energy, sag })
  want.current = { energy, sag }
  useEffect(() => {
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const N = 96
    const y = new Float32Array(N), v = new Float32Array(N)
    let frame = 0, level = 0, hang = want.current.sag, last = { x: 0, y: 0, at: 0 }

    const step = (ms: number) => {
      level += (Math.max(want.current.energy, mic.level) - level) * 0.15
      hang += (want.current.sag - hang) * 0.04
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 1; i < N - 1; i++) {
          const u = i / (N - 1)
          const shake = level * Math.sin(ms * 0.021 + u * 19) * Math.sin(ms * 0.0047 + u * 5) * Math.sin(Math.PI * u) * 0.55
          v[i] = (v[i]! + (y[i - 1]! - 2 * y[i]! + y[i + 1]!) * 0.42 - y[i]! * 0.0035 + shake) * 0.982
        }
        for (let i = 1; i < N - 1; i++) y[i] = Math.max(-90, Math.min(90, y[i]! + v[i]! * 0.5))
      }
    }
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = canvas
      const dpr = Math.min(2, devicePixelRatio)
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) (canvas.width = Math.round(w * dpr)), (canvas.height = Math.round(h * dpr))
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      g.lineCap = 'round'
      const big = w > 700
      const R = big ? 24 : 16, wire = big ? 8.5 : 6, pitch = big ? 14 : 10
      const at = (x: number) => {
        const u = Math.max(0, Math.min(1, x / w)), f = u * (N - 1), i = Math.min(N - 2, Math.floor(f))
        const off = y[i]! + (y[i + 1]! - y[i]!) * (f - i)
        if (cradle) return -R * 2 + (h + R - 4) * loop(u) + off * 0.2
        return h * 0.3 + R * 0.4 + Math.max(0, h * 0.62 - R) * hang * 4 * u * (1 - u) + off
      }
      const color = getComputedStyle(canvas).color
      // Coils are spaced along the cord itself, so they stay even where it hangs steeply.
      const inset = cradle ? R * 1.3 : 0, M = 240, wide = w - inset * 2
      const xs = new Float32Array(M + 1), ys = new Float32Array(M + 1), run = new Float32Array(M + 1)
      for (let i = 0; i <= M; i++) {
        // Steps are finer near the ends, where a loop is steepest.
        const u = cradle ? (1 - Math.cos((Math.PI * i) / M)) / 2 : i / M
        ys[i] = at(u * w)
        // A loop opens a little towards the top, as if hung from two hooks.
        xs[i] = cradle ? w / 2 + (u - 0.5) * wide * (1 - 0.1 * Math.max(0, ys[i]! / h)) : u * wide
        if (i) run[i] = run[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!)
      }
      const long = run[M]!
      const point = (s: number) => {
        let lo = 0, hi = M - 1
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (run[mid]! <= s) lo = mid; else hi = mid - 1 }
        const dx = xs[lo + 1]! - xs[lo]!, dy = ys[lo + 1]! - ys[lo]!, len = Math.hypot(dx, dy) || 1, d = s - run[lo]!
        return { x: xs[lo]! + (dx / len) * d, y: ys[lo]! + (dy / len) * d, tx: dx / len, ty: dy / len }
      }
      const turns = Math.ceil(long / pitch) + 6
      // One half-turn of the coil, following the slope of the cord.
      const half = (n: number, front: boolean, lift = 0) => {
        if (front) g.beginPath()
        for (let k = 0; k <= 10; k++) {
          const a = Math.PI * (front ? k / 10 : 1 + k / 10)
          const x0 = (n - 3 + a / (2 * Math.PI)) * pitch
          const p = point(x0)
          const across = Math.cos(a) * -(R - lift), along = Math.sin(a) * (front ? 1 : -1) * R * 0.2
          const px = p.x - p.ty * across + p.tx * along, py = p.y + p.tx * across + p.ty * along
          if (k) g.lineTo(px, py)
          else g.moveTo(px, py)
        }
      }
      g.beginPath()
      for (let n = 0; n < turns; n++) half(n, false)
      g.strokeStyle = color; g.lineWidth = wire; g.stroke()
      g.strokeStyle = 'rgb(0 0 0 / 0.62)'; g.stroke()
      for (let n = 0; n < turns; n++) {
        half(n, true)
        g.strokeStyle = 'rgb(0 0 0 / 0.55)'; g.lineWidth = wire + 2.5; g.stroke()
        g.strokeStyle = color; g.lineWidth = wire; g.stroke()
        half(n, true, R * 0.22)
        g.strokeStyle = 'rgb(255 255 255 / 0.5)'; g.lineWidth = wire * 0.24; g.stroke()
      }
      if (cradle) {
        // The loop fades in from above. Done here because a CSS mask is slow over something that moves.
        const fade = g.createLinearGradient(0, 0, 0, h * 0.22)
        fade.addColorStop(0, '#000')
        fade.addColorStop(1, 'transparent')
        g.globalCompositeOperation = 'destination-out'
        g.fillStyle = fade
        g.fillRect(0, 0, w, h * 0.22)
        g.globalCompositeOperation = 'source-over'
      }
    }
    const tick = (ms: number) => {
      const before = hang
      step(ms)
      // A cord at rest needs no redrawing.
      if (level > 0.01 || Math.abs(hang - before) > 0.0005 || v.some((n) => Math.abs(n) > 0.02)) draw()
      frame = requestAnimationFrame(tick)
    }
    const seen = new IntersectionObserver(([e]) => (cancelAnimationFrame(frame), e?.isIntersecting && (frame = requestAnimationFrame(tick))))
    const pluck = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      const x = e.clientX - box.left, py = e.clientY - box.top
      const dt = Math.max(8, e.timeStamp - last.at), vy = ((py - last.y) / dt) * 16
      last = { x, y: py, at: e.timeStamp }
      if (cradle && Math.abs(vy) < 1) return
      if (dt > 120 || py < -20 || py > box.height + 20) return
      const c = (x / box.width) * (N - 1)
      const { sag } = want.current, u = x / box.width
      const cord = cradle ? box.height * loop(u) : box.height * 0.3 + box.height * 0.6 * sag * 4 * u * (1 - u)
      const reach = Math.exp(-(((py - cord) / 70) ** 2))
      for (let i = 1; i < N - 1; i++) v[i] = v[i]! + Math.max(-9, Math.min(9, vy)) * reach * Math.exp(-(((i - c) / 5) ** 2)) * 0.6
    }
    const resized = new ResizeObserver(draw)
    resized.observe(canvas)
    if (still) draw()
    else {
      // It drops into place when the page opens.
      for (let i = 1; i < N - 1; i++) y[i] = -60 * Math.sin((Math.PI * i) / (N - 1))
      // Nothing is drawn while it is off screen.
      seen.observe(canvas)
      addEventListener('pointermove', pluck, { passive: true })
    }
    return () => (cancelAnimationFrame(frame), removeEventListener('pointermove', pluck), resized.disconnect(), seen.disconnect())
  }, [])
  return <canvas ref={ref} aria-hidden className={`block w-full text-accent-bg ${className}`} />
}
