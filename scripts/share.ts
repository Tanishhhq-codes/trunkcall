/** Redraws the site icon and public/og.png, the picture shown when someone shares a link, from the running app: npm run dev, then npx tsx scripts/share.ts. Free: every /api answer is faked. */
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
await page.route('**/api/**', (r) => r.fulfill({ json: { live: true, calls: false, places: 'google', spentToday: 0, cap: 25, callsToday: 0, callCap: 6 } }))
// tsx names functions with a helper the page does not have.
await page.addInitScript('globalThis.__name = (f) => f')
await page.goto(process.argv[2] ?? 'http://localhost:5180')
await page.locator('.tc-field').waitFor()

// The icon is the logo's own drawing with its colours written in, on a dark tile.
const icon = await page.evaluate(() => {
  const from = document.querySelector('.tc-mark')!, to = from.cloneNode(true) as Element
  const hex = (c: string) => c === 'none' ? c : `#${c.match(/[\d.]+/g)!.slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, '0')).join('')}`
  const old = [...from.children]
  ;[...to.children].forEach((e, i) => {
    const s = getComputedStyle(old[i]!)
    e.removeAttribute('class')
    e.setAttribute('fill', hex(s.fill))
    if (s.stroke !== 'none') e.setAttribute('stroke', hex(s.stroke)), e.setAttribute('stroke-width', parseFloat(s.strokeWidth).toString()), e.setAttribute('stroke-linecap', s.strokeLinecap)
    if (s.strokeDasharray !== 'none') e.setAttribute('stroke-dasharray', s.strokeDasharray.replaceAll('px', ''))
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#080d26"/><g transform="translate(5 6) scale(.84)">${to.innerHTML}</g></svg>\n`
})
writeFileSync('public/favicon.svg', icon)

// The picture is the hero itself, without the parts you press.
await page.addStyleTag({ content: '.tc-island, .tc-ask, .tc-hero-side a { display: none !important; } .tc-hero { min-height: 630px; } .tc-h1 { font-size: 70px; } .tc-hero-side p { font-size: 23px; }' })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(900)
await page.screenshot({ path: 'public/og.png' })
await browser.close()
