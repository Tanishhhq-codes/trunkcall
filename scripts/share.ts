/** Redraws public/og.png, the picture shown when someone shares a link, from the running app: npm run dev, then npx tsx scripts/share.ts. Free: every /api answer is faked. */
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
await page.route('**/api/**', (r) => r.fulfill({ json: { live: true, calls: false, places: 'google', spentToday: 0, cap: 25, callsToday: 0, callCap: 6 } }))
await page.goto(process.argv[2] ?? 'http://localhost:5180')
// With reduced motion the phone rests on its last step, the answer.
await page.getByText('Best confirmed price').waitFor()
await page.evaluate(() => {
  const card = document.createElement('div')
  card.id = 'share'
  card.innerHTML = '<div><h1 class="rova-h1">Stop calling around.<br>Just tell <em>trunkcall.</em></h1><p>Voice AI that phones India’s local shops, in Hindi and Hinglish</p></div>'
  document.querySelector('.rova-stage')!.append(card)
  card.append(document.querySelector('.rova-phone-wrap')!)
  // Nothing but the card: hide every neighbour on the way up.
  for (let e: Element = card; e !== document.body; e = e.parentElement!) for (const s of e.parentElement!.children) if (s !== e && !/^(SCRIPT|STYLE)$/.test(s.tagName)) (s as HTMLElement).style.display = 'none'
})
await page.addStyleTag({ content: `
  #share { position: fixed; inset: 0; z-index: 99; background: #0c0c0b; display: flex; align-items: center; justify-content: space-between; padding: 0 44px 0 64px; }
  #share h1 { font-size: 74px; white-space: nowrap; margin: 0; }
  #share p { margin-top: 34px; font-size: 28px; line-height: 1.35; color: #b5b5ae; max-width: 500px; }
  #share .rova-phone-wrap { flex: none; width: 440px; zoom: .9; }` })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(700)
await page.screenshot({ path: 'public/og.png' })
await browser.close()
