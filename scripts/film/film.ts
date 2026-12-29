/**
 * Films scripts/film/film.html into public/film: a wide cut and a tall one for phones, without sound, each with a first picture.
 * Run: npx tsx scripts/film/film.ts          (needs ffmpeg, and Chrome or Edge)
 *      npx tsx scripts/film/film.ts 4 12.5   (only pictures at those seconds, in shots/, to check a change)
 */
import { spawn } from 'node:child_process'
import { mkdirSync, renameSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { coil } from '../../src/coil.ts'
import { DIAL, FACE } from '../../src/Elephant.tsx'

const FPS = 30, LONG = 31, looks = process.argv.slice(2).map(Number)
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : { channel: process.env.BROWSER ?? 'msedge' })
mkdirSync('public/film', { recursive: true })
mkdirSync('shots', { recursive: true })
await Promise.all([['wide', 1920, 1080], ['tall', 1080, 1350]].map(async ([name, width, height]) => {
  const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
  page.on('pageerror', (e) => console.error(name, e.message))
  await page.goto(new URL('film.html', import.meta.url).href)
  await page.evaluate(`window.__name = (f) => f; Promise.all(['500 40px Anek', '640 40px Anek', '400 40px Courier', '700 40px Courier'].map((f) => document.fonts.load(f, 'a₹')))`)
  await page.evaluate(`setup({ face: ${JSON.stringify(FACE)}, dial: ${JSON.stringify(DIAL)}, coil: ${coil.toString()} })`)
  const at = async (t: number, path?: string) => { await page.evaluate(`frame(${t})`); return page.screenshot({ type: 'jpeg', quality: 92, ...(path && { path }) }) }
  if (looks.length) { for (const t of looks) await at(t, `shots/film-${name}-${t}.jpg`); return }
  await at(4.9, `public/film/${name}.jpg`)
  const part = `shots/${name}.part.mp4`
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '23', '-preset', 'slow', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', part], { stdio: ['pipe', 'inherit', 'inherit'] })
  const done = new Promise<void>((yes, no) => ff.on('exit', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : yes())))
  for (let n = 0; n < LONG * FPS; n++) { const shot = await at(n / FPS); if (!ff.stdin.write(shot)) await new Promise((r) => ff.stdin.once('drain', r)) }
  ff.stdin.end()
  await done
  renameSync(part, `public/film/${name}.mp4`)
}))
await browser.close()
