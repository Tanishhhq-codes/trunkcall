/** The footer: thousands of dots that make a moonlit road, a trunk line and a family of elephants walking home along it. The dots step aside for the pointer. */
import { useRef } from 'react'
import { dice, sheet, useScene } from './stage.ts'

const TAU = Math.PI * 2
const CREAM = 0xffcfe6f1, DIM = 0xffb08a7a, RED = 0xff3b56e8, GOLD = 0xff1fb4ff, COBALT = 0xff8c2a12
const BODY = 'M22 66C18 36 48 18 84 20c20-6 42 0 56 12 8 8 10 24 6 40-4 18-14 28-30 30-26 6-60 6-78 0-12-4-14-20-16-36z'
const HEAD = 'M132 30c8-16 34-20 46-6 9 10 9 24 6 36-2 18 6 36 4 56-1 10 8 12 12 6l8 5c-7 15-30 13-30-7 0-18-5-34-14-42-16 6-32-6-34-24-1-9 0-17 2-24z'
const EAR = 'M140 28c-20-6-32 14-26 38 5 18 20 22 28 6 6-14 8-34-2-44z'
const TUSK = 'M172 78c6 10 16 13 26 7-9 1-16-4-19-12z'
const CLOTH = 'M52 21c20-8 44-8 60-1l4 40c-20 8-46 8-66 1z'
const LEGS = [[36, 0], [62, 1], [104, 1], [126, 0]] as const

type Dot = [x: number, y: number, tone: number]
/** Fills a drawing with dots: thick where the moon is, thin in the shade. */
function dots(d: string, per: number, seed: number, tone: number, shade: (x: number, y: number) => number): Dot[] {
  const [, g] = sheet(1, 1), path = new Path2D(d), r = dice(seed), out: Dot[] = []
  for (let i = 0; i < per; i++) {
    const x = r() * 220, y = r() * 160
    if (r() < shade(x, y) && g.isPointInPath(path, x, y)) out.push([x, y, tone])
  }
  return out
}
const lit = (top: number, bottom: number) => (_x: number, y: number) => Math.max(0.16, 1 - Math.max(0, y - top) / (bottom - top)) ** 1.4
const elephant = (k: number) => {
  const cloth = new Path2D(CLOTH), ear = new Path2D(EAR), [, g] = sheet(1, 1)
  return {
    body: [...dots(BODY, 15000 * k, 1, CREAM, lit(10, 112)).filter(([x, y]) => !g.isPointInPath(cloth, x, y) && !g.isPointInPath(ear, x, y)), ...dots(CLOTH, 15000 * k, 2, RED, () => 0.85).filter(([x, y]) => Math.hypot(x - 83, y - 42) > 17),
      ...dots(CLOTH, 26000 * k, 3, GOLD, (x, y) => { const d = Math.hypot(x - 83, y - 42), a = Math.atan2(y - 42, x - 83); return d < 15 && d > 3.5 && !(d > 7 && d < 12 && Math.cos(a * 8) > 0.25) ? 0.9 : 0 })],
    head: [...dots(HEAD, 15000 * k, 4, CREAM, lit(4, 150)).filter(([x, y]) => !g.isPointInPath(ear, x, y) && Math.hypot(x - 166, y - 40) > 2.6), ...dots(TUSK, 30000 * k, 5, CREAM, () => 1)],
    ear: dots(EAR, 15000 * k, 6, CREAM, (x) => 0.14 + Math.max(0, (128 - x) / 24)),
    legs: LEGS.map(([x], i) => dots(`M${x} 84h22l-2 58h-18z`, 15000 * k, 7 + i, CREAM, (px, y) => (i % 3 ? 0.24 : 0.55) * (1.1 - (px - x) / 30) * (y > 137 ? 1.6 : 1))),
  }
}
const wave = (x: number, T: number) => Math.sin((x / T) * TAU * 2) * 9 + Math.sin((x / T) * TAU * 5 + 1) * 4 + Math.sin((x / T) * TAU * 11 + 2) * 1.5

export function Herd({ call }: { call: number }) {
  const rung = useRef(0), asked = useRef(call)
  if (asked.current !== call) (asked.current = call), (rung.current = -1)
  const ref = useScene((c, W, H, dpr) => {
    const g = c.getContext('2d')!, w = c.width, h = c.height
    const frame = g.createImageData(w, h), ink = new Uint32Array(frame.data.buffer)
    const r = dice(3), small = W < 700, T = Math.max(W * 1.25, 900), base = H * 0.8, dot = Math.max(1, Math.round(dpr * 1.1))
    const land = new Float32Array(Math.min(46000, W * 34) * 3)
    for (let i = 0; i < land.length; i += 3) {
      // Tufts and furrows: the noise decides which dots stay near the top of the road and which sink.
      const x = r() * T, v = r() ** 1.35, tuft = 0.5 + 0.5 * Math.sin((x / T) * TAU * 23 + v * 14) * Math.sin((x / T) * TAU * 7 - v * 30)
      land[i] = x
      land[i + 1] = r() < 0.25 + 0.75 * tuft ? v : v * 0.35
      land[i + 2] = r()
    }
    const hills = Array.from({ length: small ? 2600 : 8000 }, () => [r() * W, r() ** 1.7, r()] as const)
    const stars = Array.from({ length: small ? 90 : 240 }, () => [r() * W, r() ** 1.4 * base * 0.85, r() * 6] as const)
    const mx = W * (small ? 0.76 : 0.79), my = H * (small ? 0.24 : 0.3), mr = Math.min(76, W * 0.13)
    const moon = Array.from({ length: 7000 }, () => { const a = r() * TAU, d = Math.sqrt(r()); return [Math.cos(a) * d, Math.sin(a) * d, r()] as const })
      .filter(([x, y, k]) => k < 0.25 + 0.75 * Math.max(0, 0.7 - 0.5 * x - 0.5 * y) - (Math.hypot(x + 0.25, y - 0.2) < 0.22 || Math.hypot(x - 0.35, y + 0.3) < 0.15 ? 0.45 : 0))
    const beast = elephant(small ? 1.3 : 2.4), calf = elephant(small ? 0.45 : 0.8)
    const S = small ? 0.86 : Math.min(1.5, W / 960)
    const herd = small ? [{ x: 0.3, s: S, b: beast }, { x: 0.05, s: S * 0.55, b: calf }] : [{ x: 0.42, s: S, b: beast }, { x: 0.235, s: S * 0.86, b: beast }, { x: 0.13, s: S * 0.48, b: calf }]
    const gap = T / (small ? 3 : 5), tall = H * 0.42

    return (t, _dt, p) => {
      if (rung.current === -1) rung.current = t
      const since = t - rung.current, up = rung.current && since < 2.6 ? Math.sin(Math.min(1, since / 2.6) * Math.PI) : 0
      ink.fill(0)
      const reach = 62
      const put = (x: number, y: number, tone: number, size = dot) => {
        if (p.on) {
          const dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy
          if (d2 < reach * reach) { const d = Math.sqrt(d2) || 1, f = ((1 - d / reach) ** 2 * 26) / d; x += dx * f; y += dy * f }
        }
        const X = (x * dpr) | 0, Y = (y * dpr) | 0
        if (X < 0 || Y < 0 || X >= w - size || Y >= h - size) return
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) ink[(Y + j) * w + X + i] = tone
      }
      const go = t * 16
      for (const [x, y, k] of stars) if (Math.sin(t * 1.3 + k) > -0.7) put(x, y, k > 5 ? CREAM : DIM, k > 5.6 ? dot + 1 : dot)
      for (const [x, y] of moon) put(mx + x * mr, my + y * mr, CREAM)
      for (const [x, v, k] of hills) {
        const top = base - H * 0.11 - Math.sin(x / W * 5 + 0.6) * H * 0.05 - Math.sin(x / W * 13) * H * 0.016
        put(x, top + v * (base - top), k < 0.8 ? DIM : COBALT)
      }
      // The trunk line.
      for (let i = -1; i < 7; i++) {
        const x = ((((i * gap - go) % T) + T) % T) - gap * 0.5, foot = base + wave(x + go, T)
        for (let y = 0; y < tall; y += 1.6) { put(x + ((y * 7) % 3), foot - y, CREAM); put(x + 1.5 + ((y * 3) % 2), foot - y, DIM) }
        for (const [y, l] of [[0.94, 24], [0.83, 17]] as const) for (let k = -l; k <= l; k += 1.5) put(x + k, foot - tall * y + (k & 1), CREAM)
        const nx = x + gap, nfoot = base + wave(nx + go, T)
        for (const side of [-1, 1]) for (let u = 0; u < 1; u += 3 / gap) {
          const shiver = up * Math.sin(u * 60 - t * 40) * 3
          put(x + side * 22 + gap * u, foot + (nfoot - foot) * u - tall * 0.95 + 4 * u * (1 - u) * 26 + shiver, up ? GOLD : CREAM)
        }
      }
      for (const { x, s, b } of herd) {
        const X = x * W, stride = (t * 2.1) / Math.sqrt(s), bob = Math.abs(Math.sin(stride)) * 1.6, foot = base + wave(X + go + 90 * s, T) - 142 * s
        const part = (list: Dot[], a = 0, ox = 0, oy = 0, red = true) => {
          const cos = Math.cos(a), sin = Math.sin(a)
          for (const [px, py, tone] of list) {
            const dx = px - ox, dy = py - oy
            put(X + (ox + dx * cos - dy * sin) * s, foot + (oy + dx * sin + dy * cos + bob) * s, red ? tone : CREAM)
          }
        }
        b.legs.forEach((l, i) => part(l, Math.sin(stride + LEGS[i]![1] * Math.PI + (i > 1 ? 0.6 : 0)) * 0.17, LEGS[i]![0] + 11, 84))
        for (let u = 0; u < 1; u += 0.05) put(X + (22 - Math.sin(u * 2) * 9 + Math.sin(t * 2 + u * 2) * 5 * u) * s, foot + (48 + u * 52) * s, CREAM)
        part(b.body)
        part(b.head, Math.sin(stride) * 0.025 - up * 0.42, 140, 52)
        part(b.ear, Math.sin(t * 1.6 + x * 9) * 0.07 - up * 0.2, 140, 34)
      }
      for (let i = 0; i < land.length; i += 3) {
        const x = (((land[i]! - go) % T) + T) % T, v = land[i + 1]!
        if (x > W) continue
        const top = base + wave(x + go, T)
        put(x, top + v * (H - top), land[i + 2]! < 0.86 - v * 0.35 ? CREAM : land[i + 2]! < 0.97 ? DIM : GOLD)
      }
      g.putImageData(frame, 0, 0)
    }
  }, 2)
  return <canvas ref={ref} className="tc-herd" aria-hidden />
}
