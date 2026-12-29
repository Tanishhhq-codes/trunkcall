/** Pictures made of typed characters. The elephant's ear dials while a call is on; the ball swells with whoever is speaking. */
import { useRef } from 'react'
import { DIAL, FACE } from '../Elephant.tsx'
import { mic } from '../voice.ts'
import { sheet, useScene } from './stage.ts'

const RAMP = ' .·:;+=xoX#%@'
const GOLD = '#ffb91f', CREAM = '#f6ead2'

/** `level`, if given, is read every frame: how loud the line is, 0 to 1. */
export function Ascii({ shape, live = false, level, className = '' }: { shape: 'elephant' | 'ball'; live?: boolean; level?: () => number; className?: string }) {
  const now = useRef({ live, level })
  now.current = { live, level }
  // The first picture uses the letters at hand when the page opened, even if it is drawn a little later.
  const early = useRef<boolean>(undefined)
  early.current ??= !document.fonts.check('700 12px "Courier Prime"')
  const ref = useScene((c, W, H, dpr) => {
    const g = c.getContext('2d')!
    const cell = shape === 'ball' ? Math.max(5, W / 46) : Math.max(5.5, W / 88), high = cell * 1.55
    const cols = Math.floor(W / cell), rows = Math.floor(H / high)
    const [small, s] = sheet(cols * 2, rows * 2, true)
    const face = FACE.map(([d, tone]) => [new Path2D(d), tone] as const), dial = new Path2D(DIAL.path)
    let loud = 0, turn = 0
    // Characters are stamped from a sheet: far cheaper than writing each one.
    const tones = [CREAM, GOLD, shape === 'ball' ? '#d9770f' : '#b4bbd8'], cw = Math.ceil(cell * dpr), ch = Math.ceil(high * dpr), [stamps, q] = sheet(cw * RAMP.length, ch * 3)
    q.font = `700 ${high * dpr * 0.94}px ${early.current ? '' : '"Courier Prime", '}monospace`
    early.current = false
    q.textAlign = 'center'
    q.textBaseline = 'middle'
    tones.forEach((tone, y) => { q.fillStyle = tone; [...RAMP].forEach((k, x) => q.fillText(k, (x + 0.5) * cw, (y + 0.55) * ch)) })
    // Most characters stay the same from one frame to the next, so only those that changed are drawn again.
    const left = Array.from({ length: cols + 1 }, (_, x) => Math.round(x * cell * dpr)), top = Array.from({ length: rows + 1 }, (_, y) => Math.round(y * high * dpr))
    const next = new Uint8Array(cols * rows), shown = new Uint8Array(cols * rows)
    const flush = () => {
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
        const k = next[i]!
        if (k === shown[i]) continue
        const X = left[x]!, Y = top[y]!, w = left[x + 1]! - X, h = top[y + 1]! - Y
        if (shown[i]) g.clearRect(X, Y, w, h)
        if (k) g.drawImage(stamps, (k % RAMP.length) * cw, Math.floor(k / RAMP.length) * ch, w, h, X, Y, w, h)
        shown[i] = k
      }
    }
    return (t, dt) => {
      const { live, level } = now.current
      loud += ((level?.() ?? mic.level) - loud) * Math.min(1, dt * 14)
      next.fill(0)
      const put = (x: number, y: number, light: number, tone: number) => {
        const k = Math.max(0, Math.min(RAMP.length - 1, Math.round(light * (RAMP.length - 1))))
        next[y * cols + x] = k && tone * RAMP.length + k
      }
      if (shape === 'ball') {
        const R = Math.min(W, H) * (0.4 + loud * 0.06)
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const px = (x + 0.5) * cell - W / 2, py = (y + 0.5) * high - H / 2, a = Math.atan2(py, px)
          const edge = R * (1 + (0.03 + loud * 0.13) * Math.sin(a * 5 + t * 2.4) + (0.02 + loud * 0.09) * Math.sin(a * 3 - t * 3.1)), d = Math.hypot(px, py) / edge
          if (d < 1) {
            const z = Math.sqrt(1 - d * d), swirl = Math.sin(px * 0.045 + t * 1.4 + z * 3) * Math.cos(py * 0.05 - t)
            const light = Math.max(0.12, 0.3 + z * 0.35 + (-px / edge - py / edge) * 0.28 + swirl * (0.2 + loud * 0.3))
            put(x, y, light, light > 0.62 ? 0 : swirl < -0.25 ? 2 : 1)
          } else if (live && Math.abs(d - 1.16 - ((t * 0.5) % 0.4)) < 0.035) put(x, y, 0.3, 1)
        }
        return flush()
      }
      turn += dt * (live ? 0.9 + loud * 4 : 0.12)
      s.setTransform(1, 0, 0, 1, 0, 0)
      s.clearRect(0, 0, small.width, small.height)
      const k = Math.min(W / 740, H / 640)
      s.setTransform((small.width / W) * k, 0, 0, (small.height / H) * k, ((W - 720 * k) / 2 / W) * small.width, ((H - 620 * k) / 2 / H) * small.height)
      for (const [path, tone] of face) (s.fillStyle = tone), s.fill(path)
      // The pupil, and the gap that lifts the ear off the head.
      s.globalCompositeOperation = 'destination-out'
      s.beginPath(); s.arc(180, 210, 13, 0, 7); s.fill()
      s.beginPath(); s.arc(DIAL.x, DIAL.y, 240, 0, 7); s.arc(DIAL.x, DIAL.y, 84, 0, 7, true); s.fill()
      s.globalCompositeOperation = 'source-over'
      s.translate(DIAL.x, DIAL.y)
      s.rotate(turn)
      s.translate(-DIAL.x, -DIAL.y)
      s.fillStyle = '#ff0'
      s.fill(dial, 'evenodd')
      const px = s.getImageData(0, 0, small.width, small.height).data
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const push = Math.round(Math.sin(y * 0.55 - t * 9) * loud * 2.2), i = (y * 2 * small.width + Math.max(0, Math.min(cols - 1, x + push)) * 2) * 4
        if (px[i + 3]! < 110) continue
        const tone = px[i + 2]! > 90 ? 0 : px[i + 1]! > 110 ? 1 : 2
        const n = Math.sin(x * 0.31 + t * 0.7) * Math.sin(y * 0.43 - t * 0.5) + Math.sin(x * 12.9898 + y * 78.233) * 0.35
        put(x, y, 0.68 + n * 0.2 + (tone === 1 ? 0.14 : 0) + loud * 0.15 - (y / rows) * 0.12, tone)
      }
      flush()
    }
  }, 2)
  return <canvas ref={ref} className={className} aria-hidden />
}
