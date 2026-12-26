// node render.mjs stills 1.0,2.5,…   |   node render.mjs movie [from] [to]
import { chromium } from '../node_modules/playwright-core/index.mjs'
import { spawn } from 'node:child_process'
import http from 'node:http'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
const root = resolve('..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const s = http.createServer(async (q, r) => { try { const p = resolve(root, '.' + decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(root) || /[\\/]\.env/.test(p)) throw 0; r.setHeader('Content-Type', types[extname(p)] ?? 'application/octet-stream'); r.end(await readFile(p)) } catch { r.statusCode = 404; r.end() } }).listen(0, '127.0.0.1')
await new Promise((ok) => s.on('listening', ok))
const b = await chromium.launch({ channel: 'msedge', args: ['--force_high_performance_gpu', '--force-color-profile=srgb'] })
const open = async () => { const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('response', (r) => r.status() >= 400 && !r.url().includes('favicon') && console.log(r.status(), r.url())); await p.goto(`http://127.0.0.1:${s.address().port}/video/film.html`); await p.evaluate(() => setup()); return p }
const grab = async (p, n, type = 'image/jpeg') => Buffer.from(await p.evaluate(async ([n, type]) => { frame(n); const b = await new Promise((r) => main.toBlob(r, type, .97)); return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b) }) }, [n, type]), 'base64')
const [, , mode, a, z] = process.argv
if (mode === 'stills') { const p = await open(); for (const t of a.split(',')) await writeFile(`out/s-${t}.jpg`, await grab(p, Math.round(Number(t) * 60))) }
else {
  const from = Math.round((a ?? 0) * 60), to = Math.round((z ?? 18) * 60), K = 4, pages = await Promise.all(Array.from({ length: K }, open)), ready = new Map(); let next = from, write = from
  const ff = spawn('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', ['-y', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', 'out/picture.mp4'], { stdio: ['pipe', 'ignore', 'ignore'] })
  const began = Date.now()
  await Promise.all(pages.map(async (p) => { while (next < to) { const n = next++; ready.set(n, await grab(p, n)); while (ready.has(write)) { const d = ready.get(write); ready.delete(write++); if (!ff.stdin.write(d)) await new Promise((r) => ff.stdin.once('drain', r)) } } }))
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log(`${to - from} frames in ${((Date.now() - began) / 1000).toFixed(0)} s`)
}
await b.close(); s.close()
