/** Redraws public/og.png, the picture shown when someone shares a link, from the running app: npm run dev, then npx tsx scripts/share.ts. Free: every /api answer is faked. */
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
await page.route('**/api/**', (r) => r.fulfill({ json: { live: true, calls: false, places: 'google', spentToday: 0, cap: 25, callsToday: 0, callCap: 6 } }))
await page.goto(process.argv[2] ?? 'http://localhost:5180')
// With reduced motion the switchboard rests while it rings the first shop.
await page.locator('.tc-board path').waitFor()
await page.evaluate(() => {
  const card = document.createElement('div')
  card.id = 'share'
  card.innerHTML = '<div><h1 class="tc-h1">Place one call. <em>We’ll make the rest.</em></h1><p>trunkcall phones India’s local shops, in Hindi and Hinglish</p></div>'
  const board = document.querySelector('.tc-board')!
  board.parentElement!.append(card)
  card.append(board)
  // Nothing but the card: hide every neighbour on the way up.
  for (let e: Element = card; e !== document.body; e = e.parentElement!) for (const s of e.parentElement!.children) if (s !== e && !/^(SCRIPT|STYLE)$/.test(s.tagName)) (s as HTMLElement).style.display = 'none'
})
await page.addStyleTag({ content: `
  #share { position: fixed; inset: 0; z-index: 99; background: var(--color-background-body); display: flex; flex-direction: column; justify-content: center; gap: 36px; padding: 0 70px; }
  #share h1 { font-size: 68px; margin: 0; }
  #share p { margin-top: 14px; font-size: 26px; color: var(--color-text-secondary); }` })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(900)
await page.screenshot({ path: 'public/og.png' })
await browser.close()
