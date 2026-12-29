/** Telephone wires at night. Light runs along them, and they twang like strings when the pointer crosses one. */
import { useRef } from 'react'
import { DIAL, FACE } from '../Elephant.tsx'
import { dice, useScene } from './stage.ts'

interface Wire { y0: number; y1: number; sag: number; near: number; amp: number; was: number; phase: number }
interface Pulse { wire: number; u: number; v: number; tone: string }
const TONES = ['#ffb91f', '#ffb91f', '#f6ead2', '#ff7a5e']

/** Each new `burst` sends light down every wire at once. `behind` names the typed elephant that the wires pass behind: it is mostly gaps, so its shape is cut out of them. */
export function Wires({ burst = 0, behind, className = '' }: { burst?: number; behind?: string; className?: string }) {
  const sent = useRef(burst)
  sent.current = burst
  const ref = useScene((c, W, H, dpr) => {
    const g = c.getContext('2d')!, r = dice(11), n = W < 700 ? 8 : 13
    const wires: Wire[] = Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return { y0: H * (0.02 + k * 0.5 + r() * 0.03), y1: H * (0.12 + k * 0.78 + r() * 0.04), sag: H * (0.1 + r() * 0.12), near: 0.35 + r() * 0.65, amp: 0, was: 0, phase: r() * 7 } })
    const pulses: Pulse[] = Array.from({ length: n }, (_, i) => ({ wire: i, u: r() * 1.4 - 0.2, v: 0.06 + r() * 0.1, tone: TONES[i % 4]! }))
    const stars = Array.from({ length: Math.round(W / 14) }, () => ({ x: r() * W, y: r() * H * 0.8, s: 0.5 + r() * 1.1, p: r() * 7 }))
    const body = new Path2D()
    for (const [d] of FACE) body.addPath(new Path2D(d))
    const ear = new Path2D()
    ear.arc(DIAL.x, DIAL.y, 224, 0, 7)
    let spot: { x: number; y: number; k: number } | undefined, frames = 0
    /** Where the elephant stands on this canvas, worked out as Ascii.tsx places it. */
    const find = () => {
      const e = behind && document.querySelector(behind)
      if (!e) return undefined
      const a = c.getBoundingClientRect(), b = e.getBoundingClientRect(), k = Math.min(b.width / 740, b.height / 640)
      return { x: b.left - a.left + (b.width - 720 * k) / 2, y: b.top - a.top + (b.height - 620 * k) / 2, k }
    }
    let extra: Pulse[] = [], had = sent.current
    const rest = (w: Wire, u: number) => w.y0 + (w.y1 - w.y0) * u + 4 * u * (1 - u) * w.sag
    const y = (w: Wire, u: number, t: number) => rest(w, u) + Math.sin(t * 0.7 + w.phase + u * 5) * 2 * w.near + w.amp * Math.sin(u * Math.PI) * Math.sin(u * 22 + w.phase) * Math.cos(t * 34)
    const STEPS = Math.max(40, Math.round(W / 18))
    return (t, dt, p) => {
      if (sent.current !== had) {
        had = sent.current
        extra = wires.map((_, i) => ({ wire: i, u: -0.05 - r() * 0.15, v: 0.9 + r() * 0.5, tone: TONES[i % 4]! }))
        for (const w of wires) w.amp = Math.max(w.amp, 5)
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      g.fillStyle = '#f6ead2'
      for (const s of stars) { g.globalAlpha = 0.25 + 0.3 * Math.sin(t * 0.8 + s.p) ** 2; g.fillRect(s.x, s.y, s.s, s.s) }
      wires.forEach((w) => {
        const u = p.x / W, side = Math.sign(p.y - rest(w, u))
        if (p.on && w.was && side !== w.was) w.amp = 13
        w.was = p.on ? side : 0
        w.amp *= Math.exp(-dt * 2.6)
        g.globalAlpha = 0.16 + w.near * 0.3 + Math.min(0.4, w.amp * 0.04)
        g.strokeStyle = '#a9bdf7'
        g.lineWidth = 0.7 + w.near * 1.1
        g.beginPath()
        for (let i = 0; i <= STEPS; i++) g.lineTo((i / STEPS) * W, y(w, i / STEPS, t))
        g.stroke()
      })
      g.lineCap = 'round'
      const light = (q: Pulse) => {
        const w = wires[q.wire]!, long = 0.05 + q.v * 0.12
        g.strokeStyle = q.tone
        for (let k = 0; k < 8; k++) {
          const a = q.u - (long * k) / 8, b = q.u - (long * (k + 1)) / 8
          g.globalAlpha = (1 - k / 8) ** 2 * (0.5 + w.near * 0.5)
          g.lineWidth = (1 - k / 10) * (1.6 + w.near * 2)
          g.beginPath()
          g.moveTo(a * W, y(w, a, t))
          g.lineTo(b * W, y(w, b, t))
          g.stroke()
        }
      }
      for (const q of pulses) { q.u += q.v * dt; if (q.u > 1.15) (q.u = -0.1 - r() * 0.3), (q.v = 0.06 + r() * 0.1); light(q) }
      for (const q of extra) { q.u += q.v * dt; light(q) }
      extra = extra.filter((q) => q.u < 1.3)
      g.globalAlpha = 1
      if (frames++ % 20 === 0) spot = find()
      if (!spot) return
      g.save()
      g.globalCompositeOperation = 'destination-out'
      g.translate(spot.x, spot.y)
      g.scale(spot.k, spot.k)
      g.lineWidth = 22
      g.lineJoin = 'round'
      for (const shape of [body, ear]) g.fill(shape), g.stroke(shape)
      g.restore()
    }
  }, 2)
  return <canvas ref={ref} className={className} aria-hidden />
}
