/** The telephone wire: the flower's stem, which runs down the whole page and is paid out as you scroll. It passes through every `data-wire` mark, and coils where a mark asks for it. */
import { useEffect, useRef } from 'react'
import { onScroll } from './reveal.tsx'

export function Wire() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current!, page = el.parentElement!
    const [back, front] = [...el.querySelectorAll('svg')] as [SVGSVGElement, SVGSVGElement], bead = el.querySelector<HTMLElement>('.h-bead')!
    let points: [number, number][] = [], end = 0, shown = 0
    const draw = () => {
      const top = page.getBoundingClientRect(), W = page.clientWidth
      const marks = [...page.querySelectorAll<HTMLElement>('[data-wire]')].map((m) => { const b = m.getBoundingClientRect(); return { x: b.left - top.left, y: b.top - top.top, coil: m.dataset.wire === 'coil' } })
      points = []
      for (let i = 0; i < marks.length - 1; i++) {
        const a = marks[i]!, b = marks[i + 1]!, h = b.y - a.y, n = Math.ceil(Math.abs(h) / (a.coil ? 1.6 : 9))
        const turns = Math.round(h / 21), wide = W < 760 ? 7 : 13
        for (let k = 0; k < n; k++) {
          const t = k / n, s = t * t * (3 - 2 * t)
          const x = a.x + (b.x - a.x) * s, y = a.y + h * t
          if (!a.coil) { points.push([x, y]); continue }
          // The coil of a handset's cord, straight at both ends.
          const r = wide * Math.min(1, t * 9, (1 - t) * 9), turn = t * turns * Math.PI * 2
          points.push([x + Math.sin(turn) * r, y + (Math.cos(turn) - 1) * r * 0.62])
        }
      }
      const last = marks.at(-1)
      if (!last) return
      points.push([last.x, last.y])
      end = last.y
      const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
      const paper = page.querySelector<HTMLElement>('[data-cover]')!
      const from = paper.offsetTop, to = from + paper.offsetHeight
      for (const s of [back, front]) s.setAttribute('viewBox', `0 0 ${W} ${end}`), (s.style.height = `${end}px`), s.querySelector('path')!.setAttribute('d', d)
      front.style.clipPath = `inset(${from}px 0 ${Math.max(0, end - to)}px 0)`
      follow()
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const follow = () => {
      const top = page.getBoundingClientRect().top
      const y = still ? end : Math.min(end, Math.max(0, innerHeight * 0.62 - top))
      shown = y
      el.style.setProperty('--paid', `${Math.max(0, end - y)}px`)
      const at = points.findLast((p) => p[1] <= y) ?? points[0]
      if (at) bead.style.transform = `translate(${at[0]}px, ${Math.max(y, at[1])}px)`
      bead.classList.toggle('is-end', shown >= end - 2)
    }
    const sizes = new ResizeObserver(draw)
    sizes.observe(page)
    void document.fonts?.ready.then(draw)
    const off = onScroll(follow)
    return () => (sizes.disconnect(), off())
  }, [])
  return (
    <div ref={box} className="h-wire" aria-hidden>
      <div className="h-wire-cut"><svg preserveAspectRatio="none"><path /></svg></div>
      <div className="h-wire-cut is-front"><svg preserveAspectRatio="none"><path /></svg></div>
      <i className="h-bead" />
    </div>
  )
}
