/** Redraws the site icon and public/og.png, the picture shown when someone shares a link, from the running app: npm run dev, then npx tsx scripts/share.ts. Free: every /api answer is faked. */
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
await page.route('**/api/**', (r) => r.fulfill({ json: { live: true, calls: false, places: 'google', spentToday: 0, cap: 25, callsToday: 0, callCap: 6 } }))
// tsx names functions with a helper the page does not have.
await page.addInitScript('globalThis.__name = (f) => f')
await page.goto(process.argv[2] ?? 'http://localhost:5180')
await page.locator('.tc-elephant').waitFor()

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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#12100d"/><g transform="translate(5 6) scale(.84)">${to.innerHTML}</g></svg>\n`
})
writeFileSync('public/favicon.svg', icon)

await page.evaluate(() => {
  const card = document.createElement('div')
  card.id = 'share'
  card.innerHTML = '<div><h1 class="tc-h1">Place one call. <em>We’ll make the rest.</em></h1><p>trunkcall phones India’s local shops, in Hindi and English</p></div>'
  const art = document.querySelector('.tc-hero .tc-elephant')!
  art.closest('.tc-hero')!.append(card)
  card.append(art)
  // Nothing but the card: hide every neighbour on the way up.
  for (let e: Element = card; e !== document.body; e = e.parentElement!) for (const s of e.parentElement!.children) if (s !== e && !/^(SCRIPT|STYLE)$/.test(s.tagName) && !s.querySelector('filter')) (s as HTMLElement).style.display = 'none'
})
await page.addStyleTag({ content: `
  #share { position: fixed; inset: 0; z-index: 99; background: var(--color-background-body); display: grid; grid-template-columns: 1fr 1.05fr; align-items: center; gap: 20px; padding: 0 50px 0 64px; }
  #share h1 { font-size: 78px; margin: 0; }
  #share p { margin-top: 22px; font-size: 27px; line-height: 1.3; color: var(--color-text-secondary); }` })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(900)
await page.screenshot({ path: 'public/og.png' })
await browser.close()
