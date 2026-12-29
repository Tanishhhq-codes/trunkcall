/** The flower behind the home page. It sits wherever the page leaves a place for it (`data-bloom`), and travels between them as you scroll. */
import { useEffect, useRef, useState } from 'react'
import { Field } from './Field.tsx'
import { marigold, type Pose } from './marigold.ts'

/** Who is speaking, and how loudly. trunkcall's voice opens from the centre; the shop's comes in from the rim. */
export const speech = { level: () => 0, from: 'centre' as 'centre' | 'rim' }
let struck = 0
/** One ripple through the petals. */
export const strike = () => void (struck = performance.now())

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => t * t * (3 - 2 * t)

export function Bloom() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [plain, setPlain] = useState(false)
  useEffect(() => {
    const c = ref.current!, small = innerWidth < 760
    const flower = marigold(c, small)
    if (!flower) return setPlain(true)
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const slots = [...document.querySelectorAll<HTMLElement>('[data-bloom]')]
    const wave = new Float32Array(24), past = new Float32Array(90)
    const pointer: [number, number] = [9, 9]
    let W = 0, H = 0, raf = 0, last = 0, born = 0, press = 0, over = false, scrolled = scrollY, drift = 0, blow = 0, head = 0, beat = 0, fall = 1, pace = 10, late = 0, soft = false, weak = false, stuck = 0, rest = 0, dpr = 1, shown = true, covered = false, looked = -1, lookedAt = 0
    let pose: Pose | undefined

    const place = (el: HTMLElement): Pose => {
      const b = el.getBoundingClientRect(), [open = 1, tiltX = 0, tiltY = 0] = (el.dataset.bloom ?? '').split(',').map(Number)
      return { x: ((b.left + b.width / 2) / W * 2 - 1) * (W / H), y: 1 - (b.top + b.height / 2) / H * 2, r: Math.min(b.width, b.height) / H, open, tiltX, tiltY }
    }
    /** Between two places close to each other it travels. Between distant ones it stays with the nearer, and leaves with it. */
    const target = (): Pose => {
      const all = slots.map(place)
      const next = all.findIndex((p) => p.y < 0)
      if (next < 0) return all.at(-1)!
      if (next === 0) return all[0]!
      const a = all[next - 1]!, b = all[next]!
      if (a.y - b.y > 4.2) return a.y < -b.y ? a : b
      const t = ease(a.y / (a.y - b.y))
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), r: mix(a.r, b.r, t), open: mix(a.open, b.open, t), tiltX: mix(a.tiltX, b.tiltX, t), tiltY: mix(a.tiltY, b.tiltY, t) }
    }
    /** Nothing moves: by choice, or because this device has no graphics card and every frame would hold up the page. */
    const calm = () => still.matches || weak
    const size = () => {
      if (W === c.clientWidth && H === c.clientHeight) return
      looked = -1
      W = c.clientWidth
      H = c.clientHeight
      dpr = Math.min(devicePixelRatio || 1, soft ? 1 : small ? 1.5 : 1.75)
      flower.size(W, H, dpr)
    }
    const paint = (now: number, dt: number) => {
      size()
      if (!W || !H) return
      const to = target()
      // It follows the page a little late, as a heavy flower on a stem would.
      // Going from one far place to another is a cut. Flying there would cross whatever is being read.
      if (!pose || calm() || Math.abs(to.y - pose.y) > 2) pose = { ...to }
      const f = 1 - Math.exp(-dt * 9)
      for (const k of ['x', 'r', 'open', 'tiltX', 'tiltY'] as const) pose[k] = mix(pose[k], to[k], f)
      pose.y = mix(pose.y, to.y, 1 - Math.exp(-dt * 16))
      // It never lags far behind its place, and never stays on screen after its place has left.
      pose.y = Math.abs(to.y) > 1 + to.r ? to.y : Math.max(to.y - 0.2, Math.min(to.y + 0.2, pose.y))
      const gone = Math.abs(pose.y) > 1 + pose.r * 1.3
      // Asking the page what lies on top is slow, so only after a scroll, and now and then.
      if (looked !== scrollY || now - lookedAt > 400) (looked = scrollY), (lookedAt = now), (covered = !!document.elementFromPoint(W / 2, 4)?.closest('[data-cover]') && !!document.elementFromPoint(W / 2, H - 4)?.closest('[data-cover]'))
      if (covered) { if (shown) (c.style.visibility = 'hidden'), (shown = false); return }
      if (!shown) (c.style.visibility = ''), (shown = true)

      const dy = scrollY - scrolled
      scrolled = scrollY
      drift += dy / H * 0.5
      blow = mix(blow, Math.max(-1, Math.min(1, dy / 60)), 1 - Math.exp(-dt * 5))
      press = mix(press, over ? 1 : 0, 1 - Math.exp(-dt * 6))
      // Left alone, it rings softly now and then.
      if (now - beat > 5200 && speech.level() === 0) beat = now
      const idle = (now - beat) / 1000, hit = (now - struck) / 1000
      const loud = Math.max(speech.level(), struck && hit < 0.5 ? Math.sin((hit / 0.5) * Math.PI) : 0, idle < 0.55 ? 0.3 * Math.sin((idle / 0.55) * Math.PI) : 0)
      for (let left = dt; left > 0; left -= 1 / 60) past[(head = (head + 1) % 90)] = mix(past[(head + 89) % 90]!, loud, 0.42)
      for (let i = 0; i < 24; i++) {
        const ring = speech.from === 'rim' ? 23 - i : i
        wave[i] = calm() ? 0 : past[(head + 90 - Math.round(ring * 1.7)) % 90]!
      }
      // Loose petals belong to the flower: where it is not, nothing drifts across the words.
      fall = mix(fall, gone ? 0 : 1, 1 - Math.exp(-dt * 4))
      const age = calm() ? 9 : (now - born) / 1000
      const arrive = 1 - Math.pow(1 - Math.min(1, age / 1.9), 4)
      flower.draw({ t: now / 1000, pose: { ...pose, r: gone ? 0.001 : pose.r * mix(0.82, 1, arrive), open: pose.open * mix(0.12, 1, arrive), tiltX: pose.tiltX + pointer[1] * -0.1 * press, tiltY: pose.tiltY + pointer[0] * 0.09 * press + (1 - arrive) * -0.9 }, pointer, press, wave, drift, blow, fall, show: Math.min(1, age / 0.5) })
    }
    const loop = (now: number) => {
      raf = 0
      if (now - last >= pace) {
        const gap = now - last, from = performance.now()
        born ||= now
        paint(now, Math.min(0.12, gap / 1000))
        last = now
        if (gap > 220 && gap < 3000) { if (++stuck > 3) { weak = true; soft = true; W = 0; return once() } } else stuck = 0
        // A device that cannot keep up first gets a softer picture, then fewer of them. The page always comes first.
        late = mix(late, Math.max(performance.now() - from, pace > 10 ? 0 : gap < 400 ? gap : 0), 0.12)
        if (late > 34 && !soft) (soft = true), (late = 0), (W = 0)
        else if (late > 40 && pace < 100) (pace = 100), (late = 0)
        else if (pace >= 100 && gap > pace * 1.6 && pace < 900) pace *= 1.5
      }
      wake()
    }
    const wake = () => { if (!raf && !document.hidden && !calm()) raf = requestAnimationFrame(loop) }
    const once = () => {
      if (weak) {
        // One still picture, drawn when the page has come to rest.
        c.style.opacity = '0'
        clearTimeout(rest)
        rest = window.setTimeout(() => { paint(6000, 0.02); c.style.opacity = '' }, 200)
      } else if (still.matches) (born ||= 1), paint(6000, 0.02)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pointer[0] = (e.clientX / innerWidth * 2 - 1) * (innerWidth / innerHeight)
      pointer[1] = 1 - e.clientY / innerHeight * 2
      over = true
    }
    const out = () => (over = false)
    const lost = (e: Event) => (e.preventDefault(), cancelAnimationFrame(raf), setPlain(true))
    addEventListener('pointermove', move, { passive: true })
    addEventListener('scroll', once, { passive: true })
    addEventListener('resize', once)
    document.documentElement.addEventListener('pointerleave', out)
    document.addEventListener('visibilitychange', wake)
    c.addEventListener('webglcontextlost', lost)
    once()
    wake()
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(rest)
      c.removeEventListener('webglcontextlost', lost)
      removeEventListener('pointermove', move)
      removeEventListener('scroll', once)
      removeEventListener('resize', once)
      document.documentElement.removeEventListener('pointerleave', out)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])
  return plain ? <Field className="h-plain" /> : <canvas ref={ref} className="h-bloom" aria-hidden />
}
