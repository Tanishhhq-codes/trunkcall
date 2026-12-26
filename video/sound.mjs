// node sound.mjs: writes out/mix.wav, 18 s, 48 kHz stereo. Everything is synthesised here except the voice, which is the site's own sample call.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const FF = 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', SR = 48000, LEN = 18 * SR, TAU = 2 * Math.PI
let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2147483648) - 1
const bus = () => [new Float32Array(LEN), new Float32Array(LEN)], music = bus(), fx = bus(), wet = bus(), voice = bus()
/** Adds a sound made by fn(seconds since start) at time t; pan runs -1 to 1, send is how much room it gets. */
function put(to, t, dur, gain, fn, pan = 0, send = 0) {
  const s0 = Math.round(t * SR), n = Math.round(dur * SR)
  for (let i = 0; i < n; i++) { const k = s0 + i; if (k < 0 || k >= LEN) continue; const p = typeof pan === 'function' ? pan(i / n) : pan, a = (p + 1) * Math.PI / 4, fade = Math.min(1, (n - i) / 240), v = fn(i / SR, i) * gain * fade, l = v * Math.cos(a) * 1.41, r = v * Math.sin(a) * 1.41; to[0][k] += l; to[1][k] += r; wet[0][k] += l * send; wet[1][k] += r * send }
}
const midi = (n) => 440 * 2 ** ((n - 69) / 12), lowpass = (hz) => { let y = 0; const a = 1 - Math.exp(-TAU * hz / SR); return (x) => (y += a * (x - y)) }
const band = (hz, q) => { let l = 0, b = 0; const f = 2 * Math.sin(Math.PI * hz / SR); return (x) => { l += f * b; const h = x - l - b / q; b += f * h; return b } }
/** A plucked string (Karplus-Strong), with a little buzz like a sitar bridge. */
function pluck(t, note, gain = .3, dur = 1.6, pan = 0, send = .35, bright = .5) {
  const f = midi(note), N = SR / f, n = Math.floor(N), fr = N - n, d = new Float32Array(n + 2), lp = lowpass(2200 + bright * 5000); for (let i = 0; i < d.length; i++) d[i] = lp(rnd())
  let i = 0, last = 0; put(music, t, dur, gain, () => { const a = d[i], b = d[(i + 1) % n]; const v = a * (1 - fr) + b * fr; d[i] = (v * .5 + last * .5) * .9965; last = v; i = (i + 1) % n; return Math.tanh(v * 2.2 + .12 * Math.abs(v)) * .8 }, pan, send)
}
const dha = (t, g = 1) => { let ph = 0; const lp = lowpass(900); put(music, t, .5, .75 * g, (s) => { ph += TAU * (52 + 70 * Math.exp(-s * 26)) / SR; return Math.sin(ph) * Math.exp(-s * 8) + lp(rnd()) * .5 * Math.exp(-s * 60) }, 0, .05) }
const tin = (t, g = 1, pan = .25, hz = 420) => { const b = band(2600, 3); put(music, t, .2, .3 * g, (s) => (Math.sin(TAU * hz * s) * .7 + Math.sin(TAU * hz * 1.52 * s) * .35 + Math.sin(TAU * hz * 2.03 * s) * .3) * Math.exp(-s * 24) + b(rnd()) * .5 * Math.exp(-s * 70), pan, .15) }
const clap = (t, g = 1) => { const b = band(1500, 1.6); put(music, t, .28, .5 * g, (s) => { const e = s < .024 ? Math.exp(-(s % .009) * 260) : Math.exp(-(s - .024) * 22); return b(rnd()) * e }, 0, .25) }
const shake = (t, g = 1, pan = -.3) => { let p = 0; put(music, t, .07, .1 * g, (s) => { const x = rnd(), y = x - p; p = x; return y * Math.exp(-s * 55) }, pan, .05) }
const bass = (t, note, dur, g = 1) => { let ph = 0; const f = midi(note); put(music, t, dur, .3 * g, (s) => { ph += TAU * f / SR; return Math.tanh(Math.sin(ph) * 1.6 + Math.sin(ph * 2) * .3) * Math.min(1, s * 120) * Math.exp(-s * 1.8) }) }
const click = (t, g = 1, hz = 2400, pan = 0) => { const b = band(hz, 4); put(fx, t, .05, .55 * g, (s) => b(rnd()) * Math.exp(-s * 160) + Math.sin(TAU * hz * .4 * s) * .3 * Math.exp(-s * 220), pan, .06) }
const thud = (t, g = 1, hz = 90) => { let ph = 0; const lp = lowpass(1300); put(fx, t, .45, .8 * g, (s) => { ph += TAU * (hz * .55 + hz * Math.exp(-s * 34)) / SR; return Math.sin(ph) * Math.exp(-s * 11) + lp(rnd()) * 1.4 * Math.exp(-s * 48) }, 0, .12) }
const whoosh = (t, dur, g, a, b, pan = 0) => { let l = 0, m = 0; put(fx, t, dur, g, (s) => { const u = s / dur, f = 2 * Math.sin(Math.PI * (a * (b / a) ** u) / SR); l += f * m; const h = rnd() - l - m / 1.1; m += f * h; return m * Math.sin(Math.PI * u ** 1.7) ** 1.4 }, pan, .15) }
/** An old bell telephone: two gongs and a hammer. */
const bell = (t, dur, f, g, pan) => { const parts = [1, 2.02, 2.74, 3.96, 5.4], ph = parts.map(() => 0); put(fx, t, dur, g, (s) => { const hit = (s * 21) % 1, up = Math.floor(s * 21) % 2 ? 1.19 : 1; let v = 0; parts.forEach((p, i) => { ph[i] += TAU * f * p * up / SR; v += Math.sin(ph[i]) / (i + 1.3) }); return v * Math.exp(-hit * 1.7) * Math.min(1, s * 300) }, pan, .1) }

// 0 to 2: the dial. It winds up (.08 to .62), then runs back with a tick for each hole (.7 to 1.28).
for (let i = 0; i < 9; i++) click(.14 + .46 * (.5 + Math.sign(i - 4) * .5 * Math.abs((i - 4) / 4) ** .6), .4 + i * .03, 1500 + i * 60, -.3 + i * .07)
thud(.64, .45, 150); for (let i = 0; i < 12; i++) click(.7 + i * .0483, .55, i % 2 ? 2300 : 2700, .3 - i * .05); thud(1.28, .7, 120); whoosh(1.45, .6, .8, 200, 3800)
put(music, 0, 3.72, .1, (s) => (Math.sin(TAU * 65.4 * s) + .5 * Math.sin(TAU * 98.1 * s) + .3 * Math.sin(TAU * 130.9 * s)) * Math.min(1, s * 2) * (1 + .3 * s))
// 2 to 3.72: everyone rings at once, then nothing.
bell(2.0, 1.72, 880, .15, 0); bell(2.22, 1.5, 1046, .11, -.6); bell(2.5, 1.22, 740, .11, .65); bell(2.78, .94, 1244, .09, -.9); bell(3.0, .72, 988, .1, .9); bell(3.24, .48, 1396, .085, .3)
for (const [f, t] of [[400, 2.1], [440, 2.6], [480, 3.05]]) put(fx, t, 3.72 - t, .06, (s) => Math.sin(TAU * f * s) * (1 + Math.sin(TAU * 25 * s)) * ((s % .6) < .4 ? 1 : 0), f === 440 ? .5 : -.4)
thud(3.72, .5, 70)
// 4 to 5: the letters gather. Tiny clicks thicken, a low swell rises.
for (let i = 0; i < 70; i++) { const u = Math.abs(rnd()); click(4.05 + .75 * Math.sqrt(u), .1 + .13 * u, 2500 + 2500 * Math.abs(rnd()), rnd() * .9) }
put(music, 4.0, 1.0, .26, (s) => { const u = s; return (Math.sin(TAU * (48 * s + 12 * s * s)) + .4 * Math.sin(TAU * (131 * s + 33 * s * s))) * u * u }); whoosh(4.3, .7, .75, 300, 6500)
// 5 onwards: the band. 120 beats a minute, notes from Raag Bhupali (C D E G A).
thud(5.0, 1.0, 70)
const groove = (a, b, g = 1, full = true) => { for (let t = a; t < b - .01; t += .125) { const s = Math.round((t % 1) * 8) % 8; if (s === 0 || s === 3 || (s === 6 && full)) dha(t, g * (s ? .75 : 1)); if (s === 4 && full) clap(t, g); if ([1, 2, 5, 7].includes(s)) tin(t, g * [0, .5, .8, 0, 0, .8, 0, .6][s], s % 2 ? .3 : -.25, s === 2 ? 392 : 523); shake(t, g * (s % 2 ? .6 : 1)) } }
const RIFF = [72, null, 76, 79, null, 76, 74, null, 72, 74, 76, null, 79, 81, 79, 76]
const riff = (a, b, g = .24, up = 0) => { for (let t = a, i = 0; t < b - .01; t += .125, i++) { const n = RIFF[i % 16]; if (n) pluck(t, n + up, g, 1.1, i % 2 ? .35 : -.35) } }
const low = (a, b, g = 1) => { for (let t = a; t < b - .01; t += .5) bass(t, [36, 36, 43, 40, 45, 43][Math.round((t - a) * 2) % 6], .48, g) }
const drone = (a, b, g = .05) => { for (const [n, p] of [[48, -.5], [55, .5], [60, 0]]) put(music, a, b - a, g, (s) => { const e = Math.min(1, s * 5, (b - a - s) * 5), f = midi(n); let v = 0; for (let k = 1; k < 8; k++) v += Math.sin(TAU * f * k * s + k) / k * (.6 + .4 * Math.sin(TAU * (.21 * k) * s + k)); return v * e }, p, .2) }
groove(5, 7.5); riff(5, 7.5); low(5, 7.5); drone(5, 8.3)
whoosh(5.72, .4, .5, 500, 2800)
for (let i = 0; i < 19; i++) click(6.1 + i * .46 / 19, .32 + .08 * Math.abs(rnd()), 3000 + 500 * rnd(), -.25 + i * .02)
click(6.62, .4, 1800, .4); click(7.2, 1.1, 1500); thud(7.2, .35, 170)
// 7.5 to 8.25: the cord flies, ringing, and goes in.
whoosh(7.42, .85, 1.1, 350, 4200, (u) => -.9 + 1.2 * u); for (const f of [400, 425]) put(fx, 7.62, .56, .06, (s) => Math.sin(TAU * f * s) * (1 + .6 * Math.sin(TAU * 25 * s)), (u) => .9 - .6 * u, .2)
for (let t = 7.5; t < 8.2; t += .125) tin(t, .5 + (t - 7.5), .3 * Math.sin(t * 40), 392 + (t - 7.5) * 300)
thud(8.25, 1.1, 100); click(8.25, 1.2, 1100, .15); click(8.275, .8, 2600, .15); pluck(8.28, 84, .16, .9, .15)
// 8.5 to 10.9: the voice. Only a low string and a soft pulse underneath.
drone(8.5, 12.5, .032); low(8.5, 11, .45); for (const t of [8.5, 9, 9.5, 10]) tin(t + .25, .3, -.4, 392), shake(t, .5)
const said = execFileSync(FF, ['-loglevel', 'error', '-ss', '15.264', '-t', '2.136', '-i', '../public/voice/hear-dentist.mp3', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 26 }), v = new Float32Array(said.buffer.slice(said.byteOffset, said.byteOffset + said.length)), vp = v.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
put(voice, 8.6, v.length / SR, .95 / vp, (s, i) => v[i] * Math.min(1, i / 300), 0, .04)
for (let i = 0; i < 14; i++) click(9.78 + i * .036, .16, 1900 + 200 * rnd(), .3)
whoosh(8.48, .3, .45, 700, 3000); click(9.1, .35, 900)
const stamp = (t, g, p) => { thud(t, g, 115); click(t, g, 900, p); whoosh(t - .1, .11, .4 * g, 900, 2600, p) }
stamp(10.5, 1.1, .2); stamp(11.75, 1, .45)
whoosh(10.95, .4, .6, 500, 3200, (u) => .5 - u); groove(11, 12.5, .85); riff(11, 12.5, .22); low(11, 12.5)
for (let i = 0; i < 6; i++) click(11.36 + i * .045, .3, 1900, .5)
// 12.5 to 15: one note and one plug for each language, climbing.
;[60, 62, 64, 67, 69, 72, 74, 76, 79, 81].forEach((n, i) => { const t = 12.5 + i * .25, p = -.8 + i * .178; pluck(t, n + 12, .3, 1.4, p, .45, .8); pluck(t, n, .2, 1.2, p * .5); click(t + .11, .6, 1300 + i * 90, p); thud(t + .11, .22, 150) })
groove(12.5, 14.75, .9); low(12.5, 14.75); drone(12.5, 15); for (let i = 0; i < 4; i++) tin(14.75 + i * .0625, .6 + i * .15, -.3 + i * .2, 392 + i * 60)
// 15 to 16: it falls apart and gathers. 16: home.
thud(15.0, .7, 80); for (let i = 0; i < 60; i++) { const u = Math.abs(rnd()); click(15.02 + .85 * u, .16 * (1 - u * .4), 1800 + 3200 * Math.abs(rnd()), rnd() * .9) }
whoosh(15.35, .66, .95, 250, 6000); put(music, 15.2, .8, .16, (s) => Math.sin(TAU * (65 * s + 40 * s * s)) * (s / .8) ** 2)
thud(16.0, 1.15, 65); dha(16.0, 1); clap(16, .6); [48, 55, 60, 64, 67, 72, 76, 81].forEach((n, i) => pluck(16.0 + i * .018, n, i < 2 ? .34 : .22, 2, -.6 + i * .17, .55, .6)); bass(16, 36, 1.7, 1.1)
click(16.35, .7, 1200); thud(16.36, .3, 140); pluck(16.38, 84, .13, 1.5, .2, .6)

// The room: four combs and two all-passes a side.
const room = (x, off) => { const o = new Float32Array(LEN), combs = [1557, 1617, 1491, 1422].map((n) => ({ b: new Float32Array(n * 2 + off), i: 0, l: 0 })), alls = [225, 556].map((n) => ({ b: new Float32Array(n + off), i: 0 })); for (let k = 0; k < LEN; k++) { let s = 0; for (const c of combs) { const y = c.b[c.i]; c.l = y * .7 + c.l * .3; c.b[c.i] = x[k] + c.l * .74; c.i = (c.i + 1) % c.b.length; s += y } s *= .25; for (const a of alls) { const y = a.b[a.i]; a.b[a.i] = s + y * .5; s = y - s * .5; a.i = (a.i + 1) % a.b.length } o[k] = s } return o }
const rv = [room(wet[0], 0), room(wet[1], 23)]
// The band steps back while the voice speaks, and everything stops dead at 3.72.
const env = (t, pts) => { for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return x + (y - x) * (t - a) / (b - a) } return pts.at(-1)[1] }
const duck = [[0, 1], [8.3, 1], [8.55, .42], [10.6, .42], [10.95, 1], [18, 1]], tail = [[0, 1], [3.72, 1], [3.78, .12], [3.98, .12], [4.05, 1], [17.2, 1], [17.92, 0], [18, 0]], calm = [[0, 1], [2, 1], [3.7, .8], [3.72, 1], [18, 1]]
const mix = [0, 1].map((c) => { const o = new Float32Array(LEN); for (let k = 0; k < LEN; k++) { const t = k / SR; o[k] = (music[c][k] * env(t, duck) + fx[c][k] * env(t, calm) + voice[c][k] + rv[c][k] * .55) * env(t, tail) } return o })
const wav = (g) => { // gain, then a look-ahead limiter at -1.6 dBFS
  const top = .832, L = 240, need = new Float32Array(LEN + L + 1).fill(1), out = Buffer.alloc(44 + LEN * 4)
  for (let k = 0; k < LEN; k++) { const p = Math.max(Math.abs(mix[0][k]), Math.abs(mix[1][k])) * g; if (p > top) need[k] = top / p }
  out.write('RIFF', 0); out.writeUInt32LE(36 + LEN * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(LEN * 4, 40)
  let a = 1, worst = 1; for (let k = 0; k < LEN; k++) { let m = 1; for (let j = 0; j <= L; j += 1) if (need[k + j] < m) m = need[k + j]; a = m < a ? Math.max(m, a - (a - m) * .03) : a + (m - a) * .0003; const h = Math.min(a, need[k]); worst = Math.min(worst, h); for (const c of [0, 1]) out.writeInt16LE(Math.round(mix[c][k] * g * h * 32767), 44 + k * 4 + c * 2) }
  writeFileSync('out/mix.wav', out); return worst
}
export const measure = (f) => { const { stderr } = spawnSync(FF, ['-hide_banner', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }), s = stderr.slice(stderr.lastIndexOf('Summary')); return { lufs: +s.match(/I:\s+(-?[\d.]+)/)[1], peak: +s.match(/Peak:\s+(-?[\d.]+)/)[1], range: +s.match(/LRA:\s+(-?[\d.]+)/)[1] } }
import { spawnSync } from 'node:child_process'
let g = 1, m; for (let i = 0; i < 4; i++) { const w = wav(g); m = measure('out/mix.wav'); console.log('gain', g.toFixed(2), m, 'deepest limiting dB', (20 * Math.log10(w)).toFixed(1)); if (Math.abs(m.lufs + 14.5) < .3) break; g *= 10 ** ((-14.5 - m.lufs) / 20) }
// A plain readout, since the mix is judged by numbers as well as by ear.
const rms = (b, a, z) => { let s = 0, n = 0; for (let k = Math.round(a * SR); k < z * SR; k++) s += b[0][k] ** 2 + b[1][k] ** 2, n += 2; return (10 * Math.log10(s / n + 1e-12)).toFixed(0) }
console.log('voice against the rest while it speaks, dB:', rms(voice, 8.6, 10.4), rms([mix[0].map((x, k) => x - voice[0][k]), mix[1].map((x, k) => x - voice[1][k])], 8.6, 10.4))
console.log('level per half second:', Array.from({ length: 36 }, (_, i) => rms(mix, i / 2, i / 2 + .5)).join(' '))
