/** The slow drawings, made once each. They run in painter.ts, away from the page, so nothing on it stops meanwhile. */
import { dice, sheet as onPage } from './draw.ts'

/** A canvas in ordinary memory: a thousand soft shadows would hold up the graphics card, and with it the whole page. */
const sheet = (w: number, h: number) => {
  if (typeof OffscreenCanvas === 'undefined') return onPage(w, h, true)
  const c = new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)))
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const
}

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
  return 'transferToImageBitmap' in c ? c.transferToImageBitmap() : c
}
/** Every colour of marigold, each seen from two angles. */
export const flowers = (px: number) => HUES.flatMap((h, i) => [0.94, 0.74].map((tilt, j) => marigold(px, h, 11 + i * 7 + j, tilt)))

export const CREAM = 0xffcfe6f1, DIM = 0xffb08a7a, RED = 0xff3b56e8, GOLD = 0xff1fb4ff, COBALT = 0xff8c2a12

const BODY = 'M22 66C18 36 48 18 84 20c20-6 42 0 56 12 8 8 10 24 6 40-4 18-14 28-30 30-26 6-60 6-78 0-12-4-14-20-16-36z'
const HEAD = 'M132 30c8-16 34-20 46-6 9 10 9 24 6 36-2 18 6 36 4 56-1 10 8 12 12 6l8 5c-7 15-30 13-30-7 0-18-5-34-14-42-16 6-32-6-34-24-1-9 0-17 2-24z'
const EAR = 'M140 28c-20-6-32 14-26 38 5 18 20 22 28 6 6-14 8-34-2-44z'
const TUSK = 'M172 78c6 10 16 13 26 7-9 1-16-4-19-12z'
const CLOTH = 'M52 21c20-8 44-8 60-1l4 40c-20 8-46 8-66 1z'
export const LEGS = [[36, 0], [62, 1], [104, 1], [126, 0]] as const

export type Dot = [x: number, y: number, tone: number]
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
export const elephant = (k: number) => {
  const cloth = new Path2D(CLOTH), ear = new Path2D(EAR), [, g] = sheet(1, 1)
  return {
    body: [...dots(BODY, 15000 * k, 1, CREAM, lit(10, 112)).filter(([x, y]) => !g.isPointInPath(cloth, x, y) && !g.isPointInPath(ear, x, y)), ...dots(CLOTH, 15000 * k, 2, RED, () => 0.85).filter(([x, y]) => Math.hypot(x - 83, y - 42) > 17),
      ...dots(CLOTH, 26000 * k, 3, GOLD, (x, y) => { const d = Math.hypot(x - 83, y - 42), a = Math.atan2(y - 42, x - 83); return d < 15 && d > 3.5 && !(d > 7 && d < 12 && Math.cos(a * 8) > 0.25) ? 0.9 : 0 })],
    head: [...dots(HEAD, 15000 * k, 4, CREAM, lit(4, 150)).filter(([x, y]) => !g.isPointInPath(ear, x, y) && Math.hypot(x - 166, y - 40) > 2.6), ...dots(TUSK, 30000 * k, 5, CREAM, () => 1)],
    ear: dots(EAR, 15000 * k, 6, CREAM, (x) => 0.14 + Math.max(0, (128 - x) / 24)),
    legs: LEGS.map(([x], i) => dots(`M${x} 84h22l-2 58h-18z`, 15000 * k, 7 + i, CREAM, (px, y) => (i % 3 ? 0.24 : 0.55) * (1.1 - (px - x) / 30) * (y > 137 ? 1.6 : 1))),
  }
}
