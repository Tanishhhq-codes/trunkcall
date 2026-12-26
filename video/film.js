// trunkcall teaser: 18 s, 1920 x 1080, 60 fps. draw(g, t, f): t is the exact moment (moves between sub-frames), f the frame's own time (for steps such as typing).
const W = 1920, H = 1080, Y = '#ffc400', R = '#d6402b', K = '#12100d', P = '#1d1914', PAPER = '#f1e6cf', INK = '#1b1712', C = '#f4ede0', MUTE = '#a79c8a', GREEN = '#5fd08a', AMBER = '#ff8a1f', PAKKA = '#1c6239'
const SANS = '"Anek"', MONO = '"Prime"'
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, u) => a + (b - a) * u
const seg = (t, a, b) => cl((t - a) / (b - a))
const out = (u) => 1 - Math.pow(1 - u, 4), inn = (u) => u * u * u, io = (u) => (u < .5 ? 8 * u ** 4 : 1 - Math.pow(-2 * u + 2, 4) / 2)
const back = (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
const canvas = (w, h) => new OffscreenCanvas(w, h)
const FACE = new Path2D('M480 74C440 14 330-6 250 40 210 14 140 40 112 104 84 170 96 230 84 310c-6 44-14 80-14 126h104c2-22 8-38 18-48 24 78 110 150 250 156z')
const TUSK = new Path2D('M210 372c4 60-20 110-104 128 70 34 158 0 172-86z'), EYE = new Path2D('M140 218c18-30 56-32 76-4-20 18-54 20-76 4z')
const RIBS = new Path2D('M92 306c22 10 50 11 78 5M84 342c24 10 54 11 84 5M78 378c26 9 56 10 88 4M74 412c28 7 62 7 92 2')
const DOTS = new Path2D('M150 96l14 22-14 22-14-22zM177 92a7 7 0 1 0 14 0a7 7 0 1 0-14 0M207 76a7 7 0 1 0 14 0a7 7 0 1 0-14 0M123 156a7 7 0 1 0 14 0a7 7 0 1 0-14 0M116 186a6 6 0 1 0 12 0a6 6 0 1 0-12 0M238 66a6 6 0 1 0 12 0a6 6 0 1 0-12 0')
const CX = 478, CY = 306
const HOLE = Array.from({ length: 10 }, (_, i) => { const a = (-60 - i * 30) * Math.PI / 180; return [168 * Math.cos(a), 168 * Math.sin(a)] })
const wheelPath = () => { const p = new Path2D(), ring = (x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7) }; ring(0, 0, 222); ring(0, 0, 92); HOLE.forEach(([x, y]) => ring(x, y, 38)); return p }
let WHEEL, img = {}, specks, wall, swarm, grainTiles, atlas = {}, names

const text = (g, s, x, y, size, fill = C, o = {}) => { g.save(); g.font = `${o.w ?? 700} ${size}px ${o.f ?? SANS}`; g.letterSpacing = `${(o.ls ?? -.015) * size}px`; g.fillStyle = fill; g.textAlign = o.a ?? 'center'; g.textBaseline = 'alphabetic'; g.globalAlpha *= o.al ?? 1; if (o.blur > .3) g.filter = `blur(${o.blur}px)`; g.fillText(s, x, y); g.restore() }
/** The one line on screen: arrives almost in place, a little soft, and leaves on a cut. */
const line = (g, s, t, a, b, fill = C, y = 176, size = 92) => { if (t < a || t >= b) return; const u = out(seg(t, a, a + .16)); text(g, s, W / 2, y + (1 - u) * 16, size, fill, { al: u, blur: (1 - u) * 6, ls: -.025 }) }
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
const ringAt = (g, x, y, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke() }

function wheel(g, turn) { g.save(); g.rotate(turn); g.fillStyle = Y; g.fill(WHEEL, 'evenodd'); g.restore() }
function elephant(g, turn = 0, open = 1) {
  g.fillStyle = R; g.fill(FACE); g.fillStyle = C; g.fill(TUSK); g.strokeStyle = K; g.lineWidth = 7; g.lineCap = 'round'; g.stroke(RIBS)
  g.fillStyle = Y; g.beginPath(); g.roundRect(58, 432, 128, 26, 5); g.fill(); g.fill(DOTS)
  if (open > .05) { g.save(); g.translate(178, 212); g.scale(1, open); g.translate(-178, -212); g.fillStyle = C; g.fill(EYE); disc(g, 178, 211, 12.5, K); g.restore(); g.strokeStyle = R; g.lineWidth = 11; g.stroke(new Path2D('M134 208c20-26 62-30 88-2')) }
  else { g.strokeStyle = K; g.lineWidth = 7; g.stroke(new Path2D('M138 206c20 20 58 20 78 0')) }
  disc(g, CX, CY, 236, K); disc(g, CX, CY, 84, C); g.save(); g.translate(CX, CY); wheel(g, turn); g.restore()
}
/** The coiled cord along any curve given as points. */
function coil(g, pts, rad, pitch, width, color) {
  const run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const long = run.at(-1), turns = Math.max(1, Math.round(long / pitch)); let i = 1
  g.beginPath()
  for (let n = 0; n <= turns * 14; n++) {
    const s = n / (turns * 14) * long; while (i < pts.length - 1 && run[i] < s) i++
    const u = (s - run[i - 1]) / (run[i] - run[i - 1] || 1), a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l
    const e = Math.min(1, s / 40, (long - s) / 40), th = n / 14 * 2 * Math.PI, along = Math.cos(th) * rad * .62 * e, off = Math.sin(th) * rad * e
    const x = mix(a[0], b[0], u) + tx * along - ty * off, y = mix(a[1], b[1], u) + ty * along + tx * off
    n ? g.lineTo(x, y) : g.moveTo(x, y)
  }
  g.strokeStyle = color; g.lineWidth = width; g.lineJoin = g.lineCap = 'round'; g.stroke()
}
const bez = (a, b, c, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * b[0] + u * u * c[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * b[1] + u * u * c[1]] })
const plug = (g, x, y, r = 30, c = Y, pin = K) => { disc(g, x, y, r, c); disc(g, x, y, r * .4, pin) }

// ---------- ASCII ----------
const JOBS = ['DENTIST', 'GARAGE', 'PLUMBER', 'TUITION', 'HOTEL', 'TAILOR', 'DOCTOR', 'BAKERY', 'SALON', 'REPAIR', 'COURIER', 'BANK', 'ELECTRICIAN', 'CATERER', 'SCHOOL', 'PHARMACY', 'TAXI', 'MOBILE REPAIR', 'CARPENTER', 'LAUNDRY', 'CLINIC', 'TRAVEL AGENT']
const CW = 18, CH = 33, FS = 30
function sheet(color, size) { // every glyph once per colour, so thousands can be drawn each sub-frame
  const key = color + size; if (atlas[key]) return atlas[key]
  const w = Math.ceil(size * .72), h = Math.ceil(size * 1.2), c = canvas(w * 96, h), g = c.getContext('2d')
  g.font = `700 ${size}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = color
  for (let i = 0; i < 96; i++) g.fillText(String.fromCharCode(32 + i), w * i + w / 2, size * .92)
  return (atlas[key] = { c, w, h })
}
const glyph = (g, a, ch, x, y, s = 1) => g.drawImage(a.c, (ch.charCodeAt(0) - 32) * a.w, 0, a.w, a.h, x - a.w * s / 2, y - a.h * s / 2, a.w * s, a.h * s)
function makeWall() {
  const r = rng(5), rows = Math.ceil(H / CH) + 6, cols = Math.ceil(W / CW) + 24, words = [], cells = []
  for (let y = 0; y < rows; y++) { let x = -Math.floor(r() * 9); while (x < cols) { const w = JOBS[Math.floor(r() * JOBS.length)]; words.push({ w, x: (x - 12) * CW, y: (y - 3) * CH + 16, ring: 2.05 + r() * 1.5, loud: r() < .45 }); for (let i = 0; i < w.length; i++) if (w[i] !== ' ') cells.push([w[i], (x - 12 + i) * CW + CW / 2, (y - 3) * CH + 16]); x += w.length + 2 } }
  return { words, cells }
}
const EX = 500, EY = 268, ES = 1.24
function makeSwarm() { // the elephant as characters: one per cell of a strict grid, from the letters that were on the wall
  const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.translate(EX, EY); g.scale(ES, ES); elephant(g, 0, 1)
  const d = g.getImageData(0, 0, W, H).data, r = rng(9), from = wall.cells.filter(([, x, y]) => x > -40 && x < W + 40 && y > -40 && y < H + 40), all = []
  const tone = { [Y]: '#%@&8', [R]: '$XM5H', [C]: '0O=+Q' }
  for (let y = EY - 10; y < H; y += 15) for (let x = EX; x < EX + 930; x += 9.5) {
    const i = (Math.round(y) * W + Math.round(x)) * 4; if (d[i + 3] < 200) continue
    const [a, b, e] = [d[i], d[i + 1], d[i + 2]]; if (a < 90) continue
    const col = b < 110 ? R : e < 90 ? Y : C, s = from[Math.floor(r() * from.length)]
    all.push({ x, y, col, ch: tone[col][Math.floor(r() * 5)], c0: s[0], x0: s[1], y0: s[2], d: r() * .22 + Math.hypot(x - 960, y - 620) / 2600, bend: (r() - .5) * 500 })
  }
  return all
}
const drawWall = (g, t, f, zoom, al = 1) => {
  g.save(); g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-W / 2, -H / 2)
  const dim = sheet('#4a4132', FS), hot = sheet(AMBER, FS), lit = sheet(C, FS)
  for (const w of wall.words) {
    const age = f - w.ring, on = w.loud && age > 0 && f < 3.72, blink = on && Math.floor(age / .1) % 2 === 0 && age < 1.1
    g.globalAlpha = al * (on ? 1 : .8); const a = on ? (blink ? hot : lit) : dim, sh = on && age < 1.1 ? Math.sin(t * 160) * 2.2 : 0
    for (let i = 0; i < w.w.length; i++) glyph(g, a, w.w[i], w.x + i * CW + CW / 2 + sh, w.y)
  }
  g.restore()
}

// ---------- Paper ----------
function slip(g, x, y, w, shop, label, value, quote, typed, stampAt, t, f, best) {
  const h = 330
  g.save(); g.translate(x, y); g.fillStyle = PAPER; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); const n = Math.round(w / 26); for (let i = 1; i <= n; i++) g.lineTo(w - w / n * (i - .5), h + 15), g.lineTo(w - w / n * i, h); g.fill()
  g.fillStyle = best ? Y : '#c9b993'; g.fillRect(0, 0, w, 10)
  text(g, shop, 44, 82, 44, INK, { f: MONO, a: 'left', ls: 0 })
  g.strokeStyle = '#c9b993'; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(44, 118); g.lineTo(w - 44, 118); g.stroke(); g.setLineDash([])
  text(g, label, 44, 196, 40, INK, { f: MONO, a: 'left', w: 400, ls: 0 })
  g.fillStyle = '#8f7f5d'; for (let i = 44 + label.length * 24 + 18; i < w - 44 - value.length * 31 - 20; i += 11) g.fillRect(i, 192, 4, 4)
  const shown = value.slice(0, Math.max(0, typed)); text(g, shown, w - 44 - value.length * 31.2, 197, 52, INK, { f: MONO, a: 'left', ls: 0 })
  if (typed > 0) text(g, quote, 44, 262, 31, '#5f5545', { f: MONO, a: 'left', w: 400, ls: 0 })
  if (t >= stampAt - .085) { const u = cl((t - stampAt + .085) / .085), s = mix(3.4, 1, inn(u) * .3 + u * .7); g.save(); g.translate(w - 148, 268); g.rotate(-.09 + (1 - u) * .2); g.scale(s, s); g.globalAlpha = cl(u * 1.6); g.strokeStyle = g.fillStyle = PAKKA; g.lineWidth = 6; g.strokeRect(-104, -37, 208, 74); text(g, 'PAKKA', 0, 18, 56, PAKKA, { f: MONO, ls: .04 }); g.globalCompositeOperation = 'source-atop'; g.restore() }
  g.restore()
}
const shake = (t, at, amp) => { const a = t - at; return a < 0 || a > .32 ? [0, 0] : [Math.sin(a * 95) * amp * Math.exp(-a * 13), Math.cos(a * 81) * amp * Math.exp(-a * 13)] }

const CAPTION = 'Kal shaam ko paanch baje aa jaiye.'.split(' '), SAID = [0, .24, .52, .68, 1.02, 1.38, 1.6]
const VOICE = 8.6
const NEXT = [['தமிழ்', 'Tamil'], ['తెలుగు', 'Telugu'], ['বাংলা', 'Bengali'], ['मराठी', 'Marathi'], ['ગુજરાતી', 'Gujarati'], ['ಕನ್ನಡ', 'Kannada'], ['മലയാളം', 'Malayalam'], ['ਪੰਜਾਬੀ', 'Punjabi'], ['ଓଡ଼ିଆ', 'Odia'], ['অসমীয়া', 'Assamese']]

// ---------- Shots ----------
function dial(g, t, f) {
  const z = t < 1.52 ? 1 + t * .025 : 1.038 * Math.pow(16, inn(seg(t, 1.52, 2.0))), hx = 960, hy = 575
  const turn = (t < .62 ? io(seg(t, .08, .62)) : 1 - seg(t, .7, 1.28)) * 1.5
  g.fillStyle = K; g.fillRect(0, 0, W, H)
  g.save(); g.translate(hx, hy); g.scale(z, z); g.translate(-hx, -hy)
  g.save(); g.translate(960, 1445); g.scale(5.18, 5.18)
  disc(g, 0, 0, 236, '#0b0a08')
  const labels = ['DENTIST', 'GARAGE', 'PLUMBER', 'HOTEL', 'SALON', 'BANK', 'TAXI', 'CLINIC', 'TAILOR', 'SCHOOL']
  HOLE.forEach(([x, y], i) => { disc(g, x, y, 40, K); if (z < 3) text(g, labels[i], x, y + 3.6, 11.5, '#a79c8a', { f: MONO, ls: 0 }) })
  g.restore()
  if (t > 1.5) { g.save(); g.beginPath(); g.arc(960, 575, 197, 0, 7); g.clip(); g.fillStyle = K; g.fillRect(0, 0, W, H); g.translate(hx, hy); g.scale(1 / z, 1 / z); g.translate(-W / 2, -H / 2); drawWall(g, t, f, mix(.7, 1, seg(t, 1.52, 2)), seg(t, 1.55, 1.75)); g.restore() }
  g.save(); g.translate(960, 1445); g.scale(5.18, 5.18); wheel(g, turn)
  g.strokeStyle = 'rgba(18,16,13,.16)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 214, 0, 7); g.stroke(); g.restore()
  g.restore()
  line(g, 'So many calls to make.', t, .04, 1.6)
}
function ring(g, t, f) { g.fillStyle = K; g.fillRect(0, 0, W, H); const dead = f >= 3.72; drawWall(g, t, f, 1 + (t - 2) * .05, dead ? mix(1, .55, seg(t, 3.72, 3.9)) : 1) }
function form(g, t, f) {
  const cam = -Math.pow(seg(t, 5.78, 6.0), 3) * 1100
  g.fillStyle = K; g.fillRect(0, 0, W, H)
  if (t < 4.5) drawWall(g, t, 9, 1.1, .55 * (1 - seg(t, 4.0, 4.4)))
  g.save(); g.translate(0, cam)
  if (t < 5.3) for (const p of swarm) {
    const u = io(seg(t, 4.0 + p.d, 4.56 + p.d)), x0 = (p.x0 - 960) * 1.1 + 960, y0 = (p.y0 - 540) * 1.1 + 540, b = Math.sin(u * Math.PI) * p.bend
    const x = mix(x0, p.x, u) + b * .7, y = mix(y0, p.y, u) + b * .5; g.globalAlpha = mix(.55, 1, u)
    glyph(g, sheet(u > .3 ? p.col : '#4a4132', FS), u > .55 ? p.ch : p.c0, x, y, mix(1, .56, u))
  }
  g.globalAlpha = 1
  if (t >= 5.0) { const e = out(seg(t, 5.0, 5.3)); g.save(); g.beginPath(); g.arc(EX + 178 * ES, EY + 212 * ES, e * 1300, 0, 7); g.clip(); g.fillStyle = K; g.fillRect(EX - 40, EY - 60, 1000, 900); g.translate(EX, EY); g.scale(ES, ES); const blink = t < 5.12 ? 0 : back(seg(t, 5.12, 5.3)); elephant(g, (t < 5.5 ? io(seg(t, 5.2, 5.5)) : 1 - seg(t, 5.5, 5.8)) * .9, blink); g.drawImage(specks, -40, -60, 820, 720); g.restore()
    if (e < 1) ringAt(g, EX + 178 * ES, EY + 212 * ES, e * 1300, (1 - e) * 46, Y) }
  line(g, 'Let the elephant call.', t, 4.72, 6.1)
  g.restore()
}
function ask(g, t, f) {
  g.fillStyle = K; g.fillRect(0, 0, W, H)
  if (t < 6.75) {
    const up = (1 - out(seg(t, 6.0, 6.2))) * 900, z = mix(2.25, 1.22, io(seg(t, 6.12, 6.7))), n = Math.floor(cl((f - 6.1) / .46) * 19), iw = 1184, ih = 172, full = n > 0
    g.save(); g.translate(960, 590 + up); g.scale(z, z); g.translate(mix(-250, -592, io(seg(t, 6.12, 6.7))), -86)
    g.beginPath(); g.roundRect(1, 1, iw - 2, ih - 2, 20); g.clip(); g.drawImage(full ? img.full : img.empty, 0, 0, iw, ih)
    if (full && n < 19) { const cut = 32 + 280 * n / 19; g.fillStyle = '#261e18'; g.fillRect(cut, 26, 330 - cut + 10, 44); g.fillStyle = Y; g.fillRect(cut + 3, 32, 4, 32) }
    if (f > 6.62) { g.globalAlpha = .5; g.fillStyle = C; g.beginPath(); g.roundRect(1096, 86, 64, 64, 8); g.fill(); g.globalAlpha = 1 }
    g.restore()
  } else {
    // The real approval card. sx.. are pixels of the capture; its button sits at 472,1305 and is 332 x 72.
    const sx = 408, sy = 395, sw = 2064, sh = 1102, u = io(seg(t, 6.72, 7.04)), z = mix(.63, 1.35, u), bx = 472 + 166 - sx, by = 1341 - sy, px = mix(960 + (bx - sw / 2) * .63, 960, u), py = mix(636 + (by - sh / 2) * .63, 640, u)
    const press = f >= 7.2 && f < 7.3, gone = seg(t, 7.3, 7.42)
    g.save(); g.beginPath(); g.rect(0, 236, W, H); g.clip(); g.globalAlpha = 1 - gone; g.translate(px, py); g.scale(z, z); g.translate(-bx, -by); g.beginPath(); g.roundRect(0, 0, sw, sh, 20); g.clip(); g.drawImage(img.page, sx, sy, sw, sh, 0, 0, sw, sh); g.restore()
    { const q = g.createLinearGradient(0, 236, 0, 330); q.addColorStop(0, K); q.addColorStop(1, 'rgba(18,16,13,0)'); g.fillStyle = q; g.fillRect(0, 230, W, 100) }
    if (press) { g.save(); g.translate(px, py); g.scale(z * .95, z * .95); g.fillStyle = P; g.fillRect(-180, -42, 360, 84); g.drawImage(img.page, 472, 1305, 332, 72, -166, -36, 332, 72); g.restore() }
    if (t >= 7.3) { const v = io(seg(t, 7.3, 7.5)), h2 = mix(97, 7, v), x0 = mix(960 - 224, -40, v), x1 = mix(960 + 224, 1960, v); g.fillStyle = Y; g.beginPath(); g.roundRect(x0, py - h2 / 2, x1 - x0, h2, 6); g.fill() }
    const cu = out(seg(t, 6.8, 7.12)), mx = mix(1500, 1010, cu), my = mix(1000, 655, cu)
    if (t < 7.34) { g.save(); g.translate(mx, my); g.scale(press ? 2.1 : 2.35, press ? 2.1 : 2.35); const c = new Path2D('M0 0v19l4.600-4.200 3 7 3.400-1.500-3-6.800h6.400z'); g.fillStyle = C; g.strokeStyle = K; g.lineWidth = 1.6; g.fill(c); g.stroke(c); g.restore() }
  }
  line(g, 'Ask once.', t, 6.1, 7.36)
}
function chase(g, t, f) {
  const hit = 8.25, [sx, sy] = shake(t, hit, 20); g.fillStyle = K; g.fillRect(0, 0, W, H); g.save(); g.translate(sx, sy)
  const go = t < hit ? (t - 7.5) + inn(seg(t, 7.5, hit)) * .25 : 1.0
  for (const [k, size, col, sp] of [[0, 26, '#352e23', 2400], [1, 40, '#4a4132', 4200]]) { const a = sheet(col, size), r = rng(20 + k); for (let i = 0; i < 26 - k * 8; i++) { const w = JOBS[Math.floor(r() * JOBS.length)], y = 50 + r() * 880, x = ((r() * 5200 - go * sp) % 5200 + 5200) % 5200 - 900; for (let j = 0; j < w.length; j++) glyph(g, a, w[j], x + j * size * .6, y) } }
  const wob = Math.sin((t - 7.5) * 9) * 70 * (1 - seg(t, 7.95, hit)), px = mix(700, 1180, out(seg(t, 7.5, hit))), py = 540 + wob, sock = mix(3300, 1180, seg(t, 7.8, hit) ** .9)
  if (t < 7.62) { g.fillStyle = Y; g.fillRect(-40, 636, 40 + px, 7) }
  // The socket, its lamp and the word for it, on a clear patch so no passing word sits behind them.
  { const q = g.createRadialGradient(sock, 480, 200, sock, 480, 460); q.addColorStop(0, K); q.addColorStop(1, 'rgba(18,16,13,0)'); g.fillStyle = q; g.fillRect(sock - 460, 20, 920, 920) }
  ringAt(g, sock, 540, 150, 20, t >= hit ? Y : '#6b5a35'); disc(g, sock, 540, 92, '#0b0a08'); ringAt(g, sock, 540, 92, 12, '#3b3428')
  const live = f >= hit + .03; disc(g, sock - 92, 300, 20, live ? GREEN : AMBER); text(g, live ? 'On the line' : 'Ringing', sock - 56, 314, 42, C, { a: 'left', w: 600 })
  coil(g, bez([-60, 640], [px * .45, 760 + wob * 1.6], [px - 20, py]), 34, 34, 13, Y); plug(g, px, py, 56)
  if (t >= hit) { const u = out(seg(t, hit, hit + .25)); ringAt(g, 1180, 540, 150 + u * 330, (1 - u) * 26, Y) }
  g.restore()
}
const LAST = VOICE + SAID.at(-1)
function proof(g, t, f) {
  const cam = io(seg(t, 11.0, 11.28)); let [sx, sy] = shake(t, 10.5, 24); const s2 = shake(t, 11.75, 18); sx += s2[0]; sy += s2[1]
  g.fillStyle = K; g.fillRect(0, 0, W, H); g.save(); g.translate(sx, sy)
  // Tape
  const ty = 250 - cam * 520, slide = (1 - out(seg(t, 8.5, 8.72))) * W
  g.save(); g.translate(slide, ty); g.fillStyle = C; g.fillRect(-60, 0, W + 120, 190); g.fillStyle = K; const feed = (f - 8.5) * 150; for (let x = -(feed % 44) - 44; x < W + 60; x += 44) { g.beginPath(); g.arc(x, 20, 6, 0, 7); g.arc(x, 170, 6, 0, 7); g.fill() }
  g.font = `600 92px ${SANS}`; g.letterSpacing = '-1.4px'; const n = SAID.filter((x) => f >= VOICE + x).length, widths = CAPTION.map((w, i) => g.measureText(CAPTION.slice(0, i).join(' ') + (i ? ' ' : '')).width), total = g.measureText(CAPTION.join(' ')).width, left = 960 - total / 2
  CAPTION.slice(0, n).forEach((w, i) => { const u = out(seg(t, VOICE + SAID[i], VOICE + SAID[i] + .1)); text(g, w, left + widths[i] + (1 - u) * 30, 126, 92, K, { a: 'left', w: 600, al: u }) }); g.letterSpacing = '0px'
  g.restore()
  // Slips
  const drop = out(seg(t, 8.75, 9.15)), k1 = mix(1, .82, cam), x1 = mix(430, 96, cam), y1 = mix(500, 420, cam)
  g.save(); g.beginPath(); g.rect(-60, cam > 0 ? -60 : ty + 190, W + 120, 1200); g.clip()
  if (t > 11.05) { const u = out(seg(t, 11.05, 11.4)); g.save(); g.translate(980, 420); g.scale(.82, .82); g.beginPath(); g.rect(-60, -200, 1200, 1100); g.clip(); slip(g, 0, (1 - u) * 900, 1030, 'Sample Motors', 'Price', '₹1,200', '“barah sau rupaye”', Math.floor((f - 11.36) / .045), 11.75, t, f); g.restore() }
  g.save(); g.translate(x1, y1 - (1 - drop) * 420); g.scale(k1, k1); slip(g, 0, 0, 1060, 'Sample Dental Clinic', 'Time', 'Tomorrow, 5 pm', '“Kal shaam ko paanch baje”', Math.floor((f - 9.78) / .036), 10.5, t, f); g.restore()
  g.restore()
  if (t > 11.24) { const u = out(seg(t, 11.24, 11.45)), a = [530, 418], b = [mix(530, 1402, u), 418 + Math.sin(u * Math.PI) * -70]; coil(g, bez(a, [(a[0] + b[0]) / 2, 330 - 40 * u], b), 15, 17, 6, Y); plug(g, a[0], a[1], 24); plug(g, b[0], b[1], 24) }
  g.restore()
  line(g, 'Real words. Clear answers.', t, 11.2, 12.5)
}
function tongues(g, t, f) {
  g.fillStyle = Y; g.fillRect(0, 0, W, H)
  const i = Math.min(9, Math.floor((f - 12.5) / .25)), u = out(seg(t, 12.5 + i * .25, 12.5 + i * .25 + .13))
  g.save(); g.beginPath(); g.rect(0, 280, W, 390); g.clip()
  if (i && u < 1) text(g, NEXT[i - 1][0], 960, 560 - u * 400, 270, INK, { w: 800, ls: 0 }); text(g, NEXT[i][0], 960, 560 + (1 - u) * 400, 270, INK, { w: 800, ls: 0 }); g.restore()
  const X = (n) => 186 + n * 172, y = 800, at = i ? mix(X(i - 1), X(i), u) : mix(-80, X(0), u), hop = Math.sin(u * Math.PI) * 60
  NEXT.forEach(([w, e], n) => { ringAt(g, X(n), y, 34, 8, INK); disc(g, X(n), y, 14, n < i || (n === i && u > .7) ? INK : 'rgba(27,23,18,.25)'); if (n < i || (n === i && u > .5)) text(g, w, X(n), y + 94, 37, INK, { w: 700, ls: 0 }), text(g, e, X(n), y + 134, 25, INK, { w: 500, ls: 0 }) })
  coil(g, bez([-60, y - 20], [at * .5, y - 95 - hop], [at, y - hop]), 13, 16, 6, INK); plug(g, at, y - hop, 25, INK, Y)
  text(g, 'Hindi and English today. More coming next.', 960, 176, 82, INK, { ls: -.025 })
}
let bits
function end(g, t, f) {
  g.fillStyle = K; g.fillRect(0, 0, W, H)
  if (t < 16.2) for (const b of bits) {
    const open = seg(t, 15.0 + b.d, 15.09 + b.d)
    if (open < 1) { g.fillStyle = Y; const s = 1 - open; g.fillRect(b.x0 - 24.5 * s, b.y0 - 24.5 * s, 49 * s, 49 * s) }
    if (open > 0) { const u = io(seg(t, 15.1 + b.d, 15.62 + b.d * .8)); g.globalAlpha = 1 - seg(t, 16.0, 16.12); b.to.forEach((q, j) => glyph(g, sheet(u > .4 ? q.col : Y, FS), q.ch, mix(b.x0 + (j % 3 - 1) * 15, q.x, u) + Math.sin(u * Math.PI) * b.bend, mix(b.y0, q.y, u), mix(.85, .36, u))); g.globalAlpha = 1 }
  }
  const e = out(seg(t, 15.96, 16.1)); g.globalAlpha = e; g.drawImage(img.mark, 384, 312, 330, 330); g.globalAlpha = 1
  if (t >= 16.0) { const u = out(seg(t, 16.0, 16.22)); g.save(); g.beginPath(); g.rect(738, 250, 1000, 420); g.clip(); text(g, 'trunkcall', 744 - (1 - u) * 140, 556, 210, C, { a: 'left', w: 800, ls: -.035, al: u }); g.restore() }
  if (t >= 16.35) { const u = out(seg(t, 16.35, 16.55)); text(g, 'Your calls. Handled.', 960, 780 + (1 - u) * 14, 78, Y, { al: u, ls: -.02, blur: (1 - u) * 5 }) }
}
function draw(g, t, f) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1
  if (f < 2) dial(g, t, f); else if (f < 4) ring(g, t, f); else if (f < 6) form(g, t, f); else if (f < 7.5) ask(g, t, f); else if (f < 8.5) chase(g, t, f); else if (f < 12.5) proof(g, t, f); else if (f < 15) tongues(g, t, f); else end(g, t, f)
  if (f >= 7.5 && f < 12.5) text(g, 'Sample calls, made-up businesses', 960, 1034, 32, MUTE, { w: 500, ls: 0 })
}
/** Where things move fast each frame is the average of several moments, like a film shutter. */
const FAST = [[0, 1.3], [1.5, 2.05], [4, 5.32], [5.5, 6.25], [6.7, 8.55], [8.55, 9.2], [10.38, 10.6], [10.98, 11.45], [11.62, 11.85], [12.45, 15], [15, 16.3]]
let acc, sub
function frame(n) {
  const f = n / 60, fast = FAST.some(([a, b]) => f >= a && f < b), k = fast ? 7 : 1, g = main.getContext('2d')
  if (k === 1) draw(sub.g, f, f), acc.g.globalAlpha = 1, acc.g.drawImage(sub.c, 0, 0)
  else for (let i = 0; i < k; i++) { draw(sub.g, f + (i / k) * .55 / 60, f); acc.g.globalAlpha = 1 / (i + 1); acc.g.drawImage(sub.c, 0, 0) }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(acc.c, 0, 0)
  const r = rng(n * 7919 + 3); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .1; const ox = r() * 512, oy = r() * 512; for (let x = -ox; x < W; x += 512) for (let y = -oy; y < H; y += 512) g.drawImage(grainTiles, x, y); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
}
async function setup() {
  await document.fonts.ready
  await Promise.all([...['500', '600', '700', '800'].map((w) => `${w} 80px ${SANS}`), `400 40px ${MONO}`, `700 40px ${MONO}`].map((f) => document.fonts.load(f, 'Aa₹1' + NEXT.map((n) => n[0]).join(''))))
  const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s })
  img = { empty: await load('cap/composer.png'), full: await load('cap/composer-full.png'), page: await load('cap/approve-page.png'), mark: await load('cap/mark.svg') }
  WHEEL = wheelPath(); wall = makeWall(); swarm = makeSwarm()
  { const c = canvas(1640, 1440), g = c.getContext('2d'), r = rng(3); g.fillStyle = K; for (let i = 0; i < 26000; i++) { const x = r() * 1640, y = r() * 1440, s = .7 + r() * 1.9, u = (x / 2 - 40 - CX), v = (y / 2 - 60 - CY); if (Math.hypot(u, v) > 230) g.fillRect(x, y, s, s) } specks = c }
  { const c = canvas(512, 512), g = c.getContext('2d'), d = g.createImageData(512, 512), r = rng(77); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 128 + (r() + r() - 1) * 127, d.data[i + 3] = 255; g.putImageData(d, 0, 0); grainTiles = c }
  { // The mark as small characters, shared out between the yellow squares that break apart.
    const c = canvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img.mark, 384, 312, 330, 330); const d = g.getImageData(0, 0, W, H).data, r = rng(31), to = []
    for (let y = 312; y < 642; y += 9.5) for (let x = 384; x < 714; x += 6) { const i = (Math.round(y) * W + Math.round(x)) * 4; if (d[i + 3] < 200 || d[i] < 90) continue; to.push({ x, y, col: d[i + 1] < 110 ? R : d[i + 2] < 90 ? Y : C, ch: '#%@&8$XM5HTRUNKCALL'[Math.floor(r() * 19)] }) }
    bits = []; for (let y = 24; y < H + 24; y += 48) for (let x = 24; x < W + 24; x += 48) bits.push({ x0: x, y0: y, d: Math.hypot(x - 960, y - 540) / 1100 * .3 + r() * .06, bend: (r() - .5) * 260, to: [] })
    to.sort(() => r() - .5).forEach((q, i) => bits[i % bits.length].to.push(q)) }
  acc = { c: canvas(W, H) }; try { acc.g = acc.c.getContext('2d', { colorType: 'float16' }) } catch { acc.g = acc.c.getContext('2d') }
  sub = { c: canvas(W, H) }; sub.g = sub.c.getContext('2d')
}
