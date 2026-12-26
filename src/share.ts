/** Draws the answers as one paper slip, a picture to send on WhatsApp. It holds shops, prices and their words: never phone numbers or the user's name. */
import { recommend, show, type Job, type Shop } from '../shared/core.ts'

const W = 1080, PAD = 84
const INK = '#1b1712', PAPER = '#f1e6cf', FAINT = '#5f5545', RULE = '#c9b993', GREEN = '#1c6239', RED = '#a92b18', YELLOW = '#ffc400', PANEL = '#12100d'

/** The best shop first, then up to two others that answered. */
const shown = (j: Job): Shop[] => {
  const { best } = recommend(j)
  const chosen = j.shops.find((s) => s.id === j.chosen) ?? best
  const rest = j.shops.filter((s) => s.status === 'answered' && s !== chosen)
  return [...(chosen ? [chosen] : []), ...rest].slice(0, 3)
}

/** The same answers as words, for apps that will not take a picture. */
export function asText(j: Job) {
  const lines = shown(j).map((s) => `${s.name}: ${j.questions.map((q) => { const f = s.answer[q.id]; return `${q.label} ${f ? `${f.by === 'unsure' ? 'maybe ' : ''}${show(f, q.kind, j.currency)}` : 'not confirmed'}` }).join(', ')}`)
  return [`${j.what}${j.place ? `, ${j.place}` : ''}${j.sample ? ' (sample, made-up shops)' : ''}`, ...lines, 'Asked by trunkcall, an AI assistant. Nothing is booked.'].join('\n')
}

export async function drawSlip(j: Job): Promise<Blob> {
  const mark = new Image()
  mark.src = '/favicon.svg'
  await Promise.all([mark.decode().catch(() => {}), ...['400 30px "Courier Prime"', '700 30px "Courier Prime"', '800 60px "Anek Latin Variable"'].map((f) => document.fonts.load(f, 'A₹'))])
  const c = document.createElement('canvas'), g = c.getContext('2d')!
  c.width = W
  const slip = '"Courier Prime", "Anek Devanagari Variable", monospace', sans = '"Anek Latin Variable", "Anek Devanagari Variable", sans-serif'
  const left = PAD + 56, right = W - PAD - 56
  /** Cuts text to a width with an ellipsis. */
  const fit = (t: string, width: number) => { if (g.measureText(t).width <= width) return t; while (t && g.measureText(`${t}…`).width > width) t = t.slice(0, -1); return `${t.trim()}…` }
  const write = (t: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = 'left', width = right - left) => { g.font = font; g.fillStyle = fill; g.textAlign = align; g.fillText(fit(t, width), x, y) }
  const rule = (y: number) => { g.strokeStyle = RULE; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(left, y); g.lineTo(right, y); g.stroke(); g.setLineDash([]) }
  const paint = (draw: boolean, tall: number) => {
    if (draw) {
      g.fillStyle = PANEL
      g.fillRect(0, 0, W, tall)
      const foot = tall - 170
      g.fillStyle = PAPER
      g.beginPath()
      g.moveTo(PAD, 210)
      g.lineTo(W - PAD, 210)
      g.lineTo(W - PAD, foot)
      const teeth = 38, step = (W - 2 * PAD) / teeth
      for (let i = 1; i <= teeth; i++) g.lineTo(W - PAD - step * (i - 0.5), foot + 16), g.lineTo(W - PAD - step * i, foot)
      g.fill()
      g.fillStyle = YELLOW
      g.fillRect(PAD, 204, W - 2 * PAD, 12)
      if (mark.naturalWidth) g.drawImage(mark, PAD, 62, 104, 104)
      write('trunkcall', PAD + 128, 134, `800 62px ${sans}`, '#f4ede0')
      write('What the shops said. Nothing is booked.', W / 2, tall - 72, `500 32px ${sans}`, '#a79c8a', 'center', W - 2 * PAD)
    }
    let y = 300
    if (draw) write(j.what, left, y, `700 54px ${slip}`, INK)
    y += 48
    if (draw) write([j.place, new Date(j.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), j.sample && 'SAMPLE, made-up shops'].filter(Boolean).join('  '), left, y, `400 28px ${slip}`, FAINT)
    y += 30
    shown(j).forEach((s, i) => {
      if (draw) rule(y)
      y += 62
      if (draw) write(s.name, left, y, `700 38px ${slip}`, INK)
      if (draw && i === 0) write(j.chosen === s.id ? 'CHOSEN' : recommend(j).best === s ? 'BEST PICK' : '', right, y, `700 26px ${slip}`, FAINT, 'right')
      y += 20
      for (const q of j.questions) {
        const f = s.answer[q.id]
        y += 52
        if (draw) {
          write(q.label, left, y, `400 32px ${slip}`, INK, 'left', 300)
          const edge = f && f.by !== 'you' ? right - 130 : right
          write(f ? show(f, q.kind, j.currency) : 'Not confirmed', edge, y, `700 34px ${slip}`, f ? INK : FAINT, 'right', edge - left - 320)
          if (f && f.by !== 'you') {
            const sure = f.by === 'shop'
            g.save()
            g.translate(right - 54, y - 11)
            g.rotate(-0.08)
            g.strokeStyle = sure ? GREEN : RED
            g.lineWidth = 3
            g.strokeRect(-52, -21, 104, 42)
            write(sure ? 'PAKKA' : 'MAYBE', 0, 9, `700 27px ${slip}`, sure ? GREEN : RED, 'center')
            g.restore()
          }
        }
        if (f?.quote && f.by !== 'you') { y += 38; if (draw) write(`“${f.quote}”`, left, y, `400 26px ${slip}`, FAINT) }
      }
      y += 40
    })
    return y
  }
  const tall = Math.max(900, paint(false, 0) + 190)
  c.height = tall
  paint(true, tall)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), 'image/png'))
}
