/** The hero: a marigold field under the telephone wires at the blue hour. Every flower is drawn here, sways, and leans away from the pointer. The wires carry a voice. */
import { mic } from '../voice.ts'
import { dice, sheet, soften, useScene } from './stage.ts'

type Hue = [base: string, mid: string, tip: string, edge: string]
const HUES: Hue[] = [['#8a3200', '#f07800', '#ffa31a', '#ffd27a'], ['#a85a00', '#ffae00', '#ffd21f', '#fff0a0'], ['#6b1a00', '#d94a00', '#ff7a1c', '#ffb566']]

/** One marigold head: rings of ruffled petals, the outer ones first. `tilt` flattens it, as seen from the side. */
function marigold(size: number, hue: Hue, seed: number, tilt: number) {
  const [c, g] = sheet(size, size)
  const r = dice(seed), R = size * 0.46
  g.translate(size / 2, size / 2)
  g.rotate((r() - 0.5) * 0.5)
  g.scale(1, tilt)
  const rings = 11
  for (let k = 0; k < rings; k++) {
    const f = 1 - k / rings, n = Math.round(9 + f * 15), out = R * (0.16 + 0.84 * f ** 0.9), wide = (out * Math.PI * 1.5) / n
    const lift = -R * 0.16 * (1 - f)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.7 + (r() - 0.5) * 0.22, L = out * (0.86 + r() * 0.2), w = wide * (0.8 + r() * 0.5)
      g.save()
      g.translate(0, lift)
      g.rotate(a)
      const petal = new Path2D()
      petal.moveTo(L * 0.1, 0)
      petal.bezierCurveTo(L * 0.4, -w * 0.5, L * 0.72, -w * 0.85, L * 0.9, -w * 0.62)
      const lobes = 5
      for (let j = 1; j <= lobes; j++) {
        const y = -w * 0.62 + (w * 1.24 * j) / lobes, x = L * (0.93 + 0.07 * Math.sin((j / lobes) * Math.PI) + (r() - 0.5) * 0.05)
        petal.quadraticCurveTo(x + L * 0.07, y - (w * 0.62) / lobes, x, y)
      }
      petal.bezierCurveTo(L * 0.72, w * 0.85, L * 0.4, w * 0.5, L * 0.1, 0)
      const light = 0.5 - 0.5 * Math.sin(a + 0.5)
      const fill = g.createRadialGradient(0, 0, L * 0.25, 0, 0, L)
      fill.addColorStop(0, hue[0])
      fill.addColorStop(0.5, hue[1])
      fill.addColorStop(1, hue[2])
      g.shadowColor = 'rgba(70,18,0,.55)'
      g.shadowBlur = size * 0.022
      g.fillStyle = fill
      g.fill(petal)
      g.shadowBlur = 0
      g.globalAlpha = 0.18 + light * 0.5
      g.strokeStyle = hue[3]
      g.lineWidth = Math.max(0.6, size * 0.0045)
      g.stroke(petal)
      g.globalAlpha = 0.2 * (1 - light)
      g.fillStyle = '#3a0c00'
      g.fill(petal)
      g.restore()
    }
  }
  return c
}
/** A strip of feathery marigold leaves, dark at the foot. */
function leaves(w: number, h: number, seed: number, tone: [string, string, string], n: number, big: number) {
  const [c, g] = sheet(w, h)
  const r = dice(seed)
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = h * (0.12 + 0.88 * Math.sqrt(r())), a = -Math.PI / 2 + (r() - 0.5) * 2, L = big * (0.6 + r() * 0.8)
    g.strokeStyle = g.fillStyle = tone[Math.floor(r() * 3)]!
    g.lineWidth = L * 0.025
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(L, 0)
    g.stroke()
    for (let k = 1; k < 7; k++) for (const s of [-1, 1]) {
      const px = (L * k) / 7, l = L * 0.34 * Math.sin((k / 7) * Math.PI * 0.85 + 0.35)
      g.beginPath()
      g.moveTo(px, 0)
      g.quadraticCurveTo(px + l * 0.5, s * l * 0.35, px + l * 0.85, s * l)
      g.quadraticCurveTo(px + l * 0.1, s * l * 0.75, px, 0)
      g.fill()
    }
    g.restore()
  }
  g.globalCompositeOperation = 'source-atop'
  const dusk = g.createLinearGradient(0, 0, 0, h)
  dusk.addColorStop(0, 'rgba(8,24,40,0)')
  dusk.addColorStop(1, 'rgba(4,10,34,.88)')
  g.fillStyle = dusk
  g.fillRect(0, 0, w, h)
  return c
}

interface Bloom { x: number; y: number; len: number; size: number; img: HTMLCanvasElement; lean: number; phase: number; soft: number; bend: number; v: number }
interface Bird { x: number; wire: number; gone: number; dx: number; phase: number }

export function Field({ className = '' }: { className?: string }) {
  const ref = useScene((c, W, H, dpr) => {
    const g = c.getContext('2d')!
    const r = dice(27), small = W < 700, unit = Math.min(W * (small ? 0.3 : 0.135), H * 0.27)
    const px = Math.min(420, unit * dpr * 1.1)
    const heads = HUES.flatMap((h, i) => [0.94, 0.74].map((tilt, j) => marigold(px, h, 11 + i * 7 + j, tilt)))
    const soft = heads.map((h) => soften(h, 5)), softer = heads.map((h) => soften(h, 16))
    const pick = (from: HTMLCanvasElement[]) => from[Math.floor(r() * from.length)]!
    const bloom = (x: number, top: number, size: number, img: HTMLCanvasElement, s: number): Bloom => {
      const lean = (r() - 0.5) * 0.36, len = H * 1.04 - top
      return { x: x - Math.sin(lean) * len, y: H * 1.04, len: len / Math.cos(lean), size, img, lean, phase: r() * 7, soft: s, bend: 0, v: 0 }
    }
    // Far, middle, sharp, and close to the lens. The sky stays open at the top right, where the wires run.
    const crest = (x: number) => (small ? 0.4 : 0.5) - 0.13 * Math.exp(-(((x / W - 0.36) / 0.24) ** 2)) + 0.03 * Math.sin(x / W * 9)
    const row = (n: number, make: (x: number, i: number) => Bloom) => Array.from({ length: n }, (_, i) => make(((i + 0.2 + r() * 0.6) / n) * W, i)).sort((a, b) => b.len - a.len)
    const far = row(small ? 14 : 34, (x) => bloom(x, H * (crest(x) + 0.02 + r() * 0.12), unit * (0.24 + r() * 0.16), pick(softer), 2))
    const mid = row(small ? 7 : 15, (x) => bloom(x, H * (crest(x) - 0.03 + r() * 0.16), unit * (0.48 + r() * 0.2), pick(soft), 1))
    const near = row(small ? 5 : 10, (x, i) => bloom(x, H * (crest(x) - 0.05 + (i % 3) * 0.085 + r() * 0.05), unit * (0.8 + r() * 0.36), pick(heads), 0))
    const lens = [bloom(W * -0.01, H * 0.72, unit * 1.9, softer[0]!, 2), bloom(W * 0.99, H * 0.7, unit * 2.2, softer[2]!, 2), bloom(W * 0.6, H * 0.93, unit * 1.7, softer[4]!, 2)]
    const back = soften(leaves(W, H * 0.6, 5, ['#2c6a52', '#3b7f58', '#1d4f4a'], W / 5, unit * 0.45), 6)
    const front = leaves(W * Math.min(dpr, 1.5), H * 0.55 * Math.min(dpr, 1.5), 9, ['#2f7a3e', '#4b9a45', '#1f5a3a'], W / 4.5, unit * 0.62 * Math.min(dpr, 1.5))

    const sky = g.createLinearGradient(0, 0, 0, H * 0.75)
    for (const [at, tone] of [[0, '#0b1d78'], [0.35, '#2148c2'], [0.7, '#5b86ea'], [1, '#f2b28c']] as const) sky.addColorStop(at, tone)
    const poles = (small ? [[1.02, 0.1, 1], [0.5, 0.25, 0.55], [0.22, 0.33, 0.33], [0.06, 0.38, 0.2]] : [[0.93, 0.13, 1], [0.6, 0.25, 0.6], [0.4, 0.32, 0.36], [0.28, 0.36, 0.22], [0.2, 0.385, 0.14]]).map(([x, y, s]) => ({ x: x! * W, y: y! * H, s: s! * Math.min(1, H / 760) }))
    const lines = [{ x: W * 1.35, y: H * 0.02, s: poles[0]!.s * 1.7 }, ...poles]
    const arm = (p: { x: number; y: number; s: number }, wire: number) => [p.x + (wire - 1) * 46 * p.s, p.y + 10 * p.s] as const
    /** Where a wire hangs between two poles, `u` of the way along. It shivers when someone is speaking. */
    const hang = (k: number, wire: number, u: number, t: number) => {
      const [ax, ay] = arm(lines[k]!, wire), [bx, by] = arm(lines[k + 1]!, wire), s = lines[k]!.s
      return [ax + (bx - ax) * u, ay + (by - ay) * u + 4 * u * (1 - u) * (44 * s + Math.sin(t * 0.9 + wire) * 2) + Math.sin(u * 40 - t * 34) * mic.level * 7 * s * Math.sin(u * Math.PI)] as const
    }
    const birds: Bird[] = [0.24, 0.29, 0.33, 0.52, 0.74].map((x, i) => ({ x, wire: i % 3 === 1 ? 2 : 0, gone: 0, dx: 0.6 + r(), phase: r() * 6 }))

    const flower = (b: Bloom, t: number, dt: number, p: { x: number; y: number; on: boolean }) => {
      const wind = Math.sin(t * 0.8 + b.x * 0.004 + b.phase * 0.25) * 0.016 + Math.sin(t * 1.9 + b.phase) * 0.007
      const a = b.lean + wind + b.bend, hx = b.x + Math.sin(a) * b.len, hy = b.y - Math.cos(a) * b.len
      const dx = hx - p.x, dy = hy - p.y, reach = b.size * 1.5, d = Math.hypot(dx, dy)
      const want = p.on && d < reach ? (Math.sign(dx || 1) * (1 - d / reach) * b.size * 0.75) / b.len : 0
      b.v += ((want - b.bend) * 60 - b.v * 7) * dt
      b.bend += b.v * dt
      g.strokeStyle = b.soft === 2 ? 'rgba(60,120,90,.5)' : b.soft ? '#3c7a4c' : '#3f8a3f'
      g.lineWidth = b.size * 0.055
      g.beginPath()
      g.moveTo(b.x, b.y)
      g.quadraticCurveTo(b.x + Math.sin(b.lean) * b.len * 0.5, b.y - b.len * 0.55, hx, hy)
      g.stroke()
      g.save()
      g.translate(hx, hy)
      g.rotate(a * 1.3)
      if (!b.soft) {
        g.fillStyle = '#2f6e35'
        g.beginPath()
        g.ellipse(0, b.size * 0.24, b.size * 0.17, b.size * 0.26, 0, 0, 7)
        g.fill()
      }
      g.drawImage(b.img, -b.size / 2, -b.size / 2, b.size, b.size)
      g.restore()
    }
    return (t, dt, p) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.imageSmoothingQuality = 'high'
      g.fillStyle = sky
      g.fillRect(0, 0, W, H)
      // Poles, wires, birds.
      g.lineCap = 'round'
      for (const q of poles) {
        g.strokeStyle = '#0a1238'
        g.globalAlpha = 0.45 + q.s * 0.5
        g.lineWidth = 7 * q.s
        g.beginPath(); g.moveTo(q.x, q.y - 14 * q.s); g.lineTo(q.x, H); g.stroke()
        g.lineWidth = 5 * q.s
        for (const [y, l] of [[14, 54], [34, 40]] as const) { g.beginPath(); g.moveTo(q.x - l * q.s, q.y + y * q.s); g.lineTo(q.x + l * q.s, q.y + y * q.s); g.stroke() }
      }
      for (let k = 0; k < lines.length - 1; k++) for (let w = 0; w < 3; w++) {
        g.globalAlpha = 0.3 + lines[k + 1]!.s * 0.5
        g.lineWidth = Math.max(0.6, 1.7 * lines[k + 1]!.s)
        g.beginPath()
        for (let i = 0; i <= 40; i++) { const [x, y] = hang(k, w, i / 40, t); i ? g.lineTo(x, y) : g.moveTo(x, y) }
        g.stroke()
      }
      g.globalAlpha = 1
      // A voice on its way down the line.
      const spans = lines.length - 1, run = ((t * 0.28) % 1.5) * spans
      if (run < spans) for (let i = 0; i < 12; i++) {
        const at = run - i * 0.02
        if (at < 0) break
        const k = Math.floor(at), [x, y] = hang(k, 1, at - k, t)
        g.globalAlpha = 1 - i / 12
        g.fillStyle = '#ffd35c'
        g.beginPath(); g.arc(x, y, Math.max(1, 3.4 * lines[k + 1]!.s * (1 - i / 16)), 0, 7); g.fill()
      }
      g.globalAlpha = 1
      g.fillStyle = '#080f33'
      for (const b of birds) {
        const [x0, y0] = hang(small ? 0 : 1, b.wire, b.x, t)
        if (!b.gone && p.on && Math.hypot(p.x - x0, p.y - y0) < 90) b.gone = t
        const away = b.gone ? t - b.gone - b.phase * 0.05 : 0
        if (away > 9) b.gone = 0
        const s = 9 * lines[1]!.s
        g.save()
        if (away > 0) {
          const home = away > 6 ? 1 - (away - 6) / 3 : 1, e = Math.min(1, away / 2.5) * home
          g.translate(x0 - e * W * 0.3 * b.dx, y0 - e * H * 0.22 - Math.sin(away * 2 + b.phase) * 8 * e)
          const flap = Math.sin(t * 17 + b.phase) * s * 0.9
          g.beginPath(); g.moveTo(-s * 1.7, -flap); g.quadraticCurveTo(-s * 0.6, -s * 0.5, 0, 0); g.quadraticCurveTo(s * 0.6, -s * 0.5, s * 1.7, -flap); g.quadraticCurveTo(s * 0.5, s * 0.1, 0, s * 0.45); g.quadraticCurveTo(-s * 0.5, s * 0.1, -s * 1.7, -flap); g.fill()
        } else {
          g.translate(x0, y0 - s * 0.95)
          g.beginPath(); g.ellipse(0, 0, s * 0.62, s, 0.35, 0, 7); g.fill()
          g.beginPath(); g.arc(-s * 0.35, -s * 0.95, s * 0.46, 0, 7); g.fill()
          g.beginPath(); g.moveTo(-s * 0.7, -s); g.lineTo(-s * 1.2, -s * 0.85); g.lineTo(-s * 0.7, -s * 0.75); g.fill()
          g.beginPath(); g.moveTo(s * 0.1, s * 0.6); g.lineTo(s * 0.75, s * 1.9); g.lineTo(s * 0.45, s * 0.5); g.fill()
        }
        g.restore()
      }
      for (const b of far) flower(b, t, dt, p)
      g.drawImage(back, 0, H * 0.47, W, H * 0.6)
      for (const b of mid) flower(b, t, dt, p)
      g.drawImage(front, 0, H * 0.58, W, H * 0.55)
      for (const b of near) flower(b, t, dt, p)
      g.globalAlpha = 0.92
      for (const b of lens) flower(b, t, dt, p)
      g.globalAlpha = 1
    }
  }, 1.75)
  return <canvas ref={ref} className={className} aria-hidden />
}
