/** Drives the running app in Edge. Every /api answer is faked here: no phone rings and no credit is used. */
import { mkdir } from 'node:fs/promises'
import { chromium, type Page } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:8790'
await mkdir('shots', { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER ?? 'msedge' })
let failures = 0

const fact = (value: string | number, quote: string, by = 'shop') => ({ value, quote, by })
const QS = [{ label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the price is' }, { label: 'Available', kind: 'yesno', hi: 'stock mein hai kya', en: 'whether it is in stock' }, { label: 'Warranty', kind: 'text', hi: 'warranty kitni hai', en: 'what the warranty is' }]
const PLACES = [['Verma Infotech', '98100 00001', 1.1, 4.4, 320], ['ABC Computers', '98100 00002', 0.6, 4.1, 95], ['No Number Store', '', 0.3, 4.9, 12], ['Gupta Digital', '98100 00003', 2.2, 4.7, 540]].map(([name, phone, km, rating, ratings], i) => ({ id: `${i}`, name, phone, km, rating, ratings, address: 'Jaipur', map: 'https://maps.google.com' }))

const said = (id: string) => [{ who: 'rova', text: 'Namaste, main Trunk Call app se ek AI assistant bol raha hoon.' }, { who: 'shop', text: id.endsWith('2') ? '5,500 final, stock hai, 5 saal warranty' : '5200 lagega. Warranty kal batata hoon.' }]
async function setup(page: Page, calls: boolean) {
  const sent: { path: string; body: any }[] = [], yes = new Set<string>()
  let qs: any[] = [], n = 0
  await page.route('**/api/**', async (r) => {
    const path = new URL(r.request().url()).pathname.replace('/api/', '')
    const body = r.request().postDataJSON?.() ?? {}
    sent.push({ path, body })
    const json = (j: unknown, status = 200) => r.fulfill({ status, json: j })
    if (path === 'health') return json({ live: true, spentToday: 0.4, cap: 8, calls, callsToday: 1, callCap: 6, places: 'google' })
    if (path === 'plan') return /reminder/.test(body.text) ? json({ job: null, tasks: [{ title: 'Pay the rent', who: 'me', due: body.today }], search: '' }) : /broken/.test(body.text) ? json({ error: "Today's credit limit is used up." }, 429) : json({ job: { what: '1TB SSD', place: 'Jaipur', budget: 6000, count: 3, questions: QS, business: null }, tasks: [], search: 'computer shop' })
    if (path === 'places') return json({ places: PLACES, around: 'Jaipur', source: 'google' })
    // Like the real server: nothing is dialled without a saved yes, and each yes works once.
    if (path === 'approve') return (qs = body.questions, json({ approvals: body.shops.map((s: any) => (yes.add(`yes-${s.phone}-${++n}`), { id: `yes-${s.phone}-${n}` })) }))
    if (path === 'call') return yes.delete(body.approval) ? json({ id: `call-${body.approval.split('-')[1]}` }) : json({ error: 'This call was not approved.' }, 403)
    if (path === 'call/status') return json(body.id.endsWith('1') ? { state: 'no_answer' } : { state: 'ended', seconds: 48, lines: said(body.id) })
    if (path === 'read') {
      const [p, a, w] = (body.call ? qs : body.questions).map((q: any) => q.id)
      const all = (body.call ? said(body.call) : body.lines).map((l: any) => l.text).join(' ')
      const base = { outcome: 'answered', promise: null, say: '', lang: 'hinglish' }
      if (/quota/.test(all)) return json({ error: "Today's credit limit is used up." }, 429)
      if (/ghante baad/.test(all)) return json({ ...base, outcome: 'call_later', answer: {} })
      if (/5,500 final/.test(all)) return json({ ...base, answer: { [p]: fact(5500, '5,500 final'), [a]: fact('Yes', 'stock hai'), [w]: fact('5 years', '5 saal warranty') } })
      if (/5200/.test(all)) return json({ ...base, answer: { [p]: fact(5200, '5200 lagega') }, promise: { text: 'Tell you the warranty', due: null } })
      return json({ ...base, say: 'Ji. Warranty kitni milegi?', answer: { [p]: fact(5800, '5800'), [a]: fact('Yes', 'stock hai') } })
    }
    return json({ error: 'unexpected' }, 404)
  })
  return sent
}

async function run(name: string, width: number, height: number, light = false) {
  const context = await browser.newContext({ viewport: { width, height }, timezoneId: 'Asia/Kolkata', hasTouch: width < 700, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(7000)
  await page.clock.install({ time: new Date('2026-12-23T06:00:00Z') })
  const problems: string[] = []
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('status of 429') && problems.push(m.text().slice(0, 300)))
  page.on('pageerror', (e) => problems.push(e.message))
  const sent = await setup(page, true)
  await page.addInitScript((mode) => localStorage.getItem('trunkcall.v2') ?? localStorage.setItem('trunkcall.v2', JSON.stringify({ settings: { mode, voice: 'off' } })), light ? 'light' : 'dark')
  const check = (what: string, ok: unknown) => (ok || failures++, console.log(ok ? 'PASS' : 'FAIL', name, what))
  const has = (text: string | RegExp) => page.getByText(text).first().waitFor({ timeout: 5000 }).then(() => true, () => false)
  const button = (n: string | RegExp) => page.getByRole('button', { name: n }).first()
  const shot = async (n: string) => {
    await page.waitForTimeout(350)
    await page.screenshot({ path: `shots/${name}-${n}.png` })
    const wide = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowX) && !e.querySelector('table') && !e.closest('[aria-hidden]')).map((e) => e.className.toString().slice(0, 60)))
    check(`${n}: nothing spills sideways ${wide.join(' ')}`, !wide.length && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)))
  }
  /** Moves the clock until no call is waiting or on. A fixed number of steps is too few on a busy computer. */
  const callsEnd = async () => {
    for (let i = 0; i < 40; i++) {
      if (await page.evaluate(() => !JSON.parse(localStorage.getItem('trunkcall.v2')!).jobs.some((j: any) => j.shops.some((s: any) => ['queued', 'calling'].includes(s.status))))) return true
      await page.clock.runFor(4000)
      await page.waitForTimeout(100)
    }
    return false
  }
  const composer = () => page.getByRole('textbox').first()
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 40_000 })
    await shot('1-home')

    // The sample request, from approval to recommendation.
    await page.evaluate(() => (location.hash = '/how'))
    await button('Hear a sample call').click()
    check('sample asks before calling', await has(/^Call these 3 shops\?$/) && await has('Sample Motors, Sample Auto Care and Sample Service Point'))
    await shot('2-approve')
    await button('Approve and hear the calls').click()
    check('a call is on', await has('Made-up call'))
    await page.clock.runFor(4500)
    await shot('3-calling')
    await page.clock.runFor(110_000)
    check('names the cheapest', await has(/Sample Auto Care has the lowest fully confirmed price, ₹950/))
    check('and the faster one', await has(/Sample Motors is faster \(3 hours\), for ₹250 more/))
    check('unanswered call is shown', await has('No answer'))
    check('the promise became a follow-up', (await page.evaluate(() => JSON.parse(localStorage.getItem('trunkcall.v2')!).tasks))?.[0]?.title === 'Send the parts list')
    await shot('4-result')

    // A real request, with real calls faked at the server.
    await page.evaluate(() => (location.hash = '/settings'))
    await page.getByLabel('Calling on behalf of').fill('Asha')
    await page.getByLabel('Calling code').fill('secret')
    await shot('5-settings')
    await page.evaluate(() => (location.hash = '/home'))
    await has('Place one call')
    await composer().click()
    await page.keyboard.type('1TB SSD chahiye, 6000 ke andar, Jaipur mein')
    await page.keyboard.press('Enter')
    check('three shops with numbers are picked', await has(/^Call these 3 shops\?$/) && await has('Gupta Digital, Verma Infotech and ABC Computers'))
    check('nothing was dialled yet', !sent.some((s) => s.path === 'call'))
    check('introduces itself as an AI, by name', await has(/ek AI assistant bol raha hoon, Asha ki taraf se/))
    await shot('6-who')
    await button('Approve these 3 calls').click()
    check('on the phone', await has('Talking to the shop'))
    check('every call finishes', await callsEnd())
    check('recommends the proven price, not the lower one', await has(/ABC Computers has the lowest fully confirmed price, ₹5,500/))
    check('explains the lower one', await has(/Gupta Digital said ₹5,200, but did not confirm availability and warranty/))
    const dialled = sent.filter((s) => s.path === 'call')
    check('each shop was dialled once, never the one without a number', dialled.length === 3 && new Set(dialled.map((d) => d.body.approval)).size === 3 && dialled.every((d) => !d.body.phone) && dialled.every((d) => d.body.code === 'secret'))
    await shot('7-compared')
    await page.reload({ waitUntil: 'networkidle' })
    check('a reload keeps the answers', await has(/has the lowest fully confirmed price, ₹5,500/))
    check('and dials nobody again', sent.filter((s) => s.path === 'call').length === 3)
    await button('Go with ABC Computers').click()
    await page.getByRole('button', { name: 'Yes, choose' }).click()
    check('choice is saved', await has('Your choice'))

    // Memory pays off the second time, then a practice call.
    await page.evaluate(() => (location.hash = '/home'))
    await has('Place one call')
    await composer().click()
    await page.keyboard.type('1TB SSD again')
    await page.keyboard.press('Enter')
    check('remembers the last price', await has(/ABC Computers was best at ₹5,500/))
    check('remembers the shop', await has(/Told you ₹5,500 for 1TB SSD on 23 Dec\. You chose them/))
    await button(/^Practise with/).click()
    const reply = page.getByLabel('What the shop said')
    await reply.fill('5800, stock hai')
    await button('Reply').click()
    check('the slip fills in as you talk', await page.getByRole('dialog').getByText('₹5,800').filter({ visible: true }).first().waitFor().then(() => true, () => false))
    check('asks only what is open', await has('Ji. Warranty kitni milegi?'))
    check('the reply box stays in view', await reply.evaluate((e) => { const b = e.getBoundingClientRect(); return b.top > 0 && b.bottom <= innerHeight }))
    await shot('8-practice')
    await reply.fill('quota')
    await button('Reply').click()
    check('a failed read says why and keeps the words', (await has("Today's credit limit is used up.")) && (await reply.inputValue()) === 'quota')
    await button('End call').click()
    check('practice is labelled', await has('Answered (practice)'))

    // Asked to call later: the time is kept, one tap opens the go-ahead, and only approving dials.
    const before = sent.filter((s) => s.path === 'call').length
    await button(/^More for Verma/).click()
    await page.getByRole('menuitem', { name: 'Practise this call' }).click()
    await reply.fill('Abhi customer hai, do ghante baad call karo')
    await button('Reply').click()
    await button('See the answers').click()
    check('the time to call back is shown', await has(/^Call again: Today, \d+:\d\d pm$/))
    check('no Call again before its time', !(await button('Call again').isVisible()))
    await shot('8b-later')
    await page.clock.fastForward(2 * 3600_000 + 120_000)
    check('Call again appears when it is due', await button('Call again').isVisible())
    await shot('8c-due')
    await button('Call again').click()
    check('it asks about that shop alone', await has(/^Call Verma Infotech\?$/))
    check('and dials nobody by itself', sent.filter((s) => s.path === 'call').length === before)
    await shot('8d-again')
    await button('Approve this call').click()
    await page.waitForTimeout(300)
    check('approving dials once', sent.filter((s) => s.path === 'call').length === before + 1)
    check('the call again finishes', await callsEnd())

    await page.evaluate(() => (location.hash = '/followups'))
    check('promise from the real call is tracked', await has('Tell you the warranty'))
    await shot('9-followups')
    await page.evaluate(() => (location.hash = '/memory'))
    check('memory lists what a shop said', await has(/₹5,500 for 1TB SSD, 23 Dec \(chosen\)/))
    await shot('10-memory')
    await button('Forget everything').click()
    await button('Forget it all').click()
    check('everything can be forgotten', await has(/After the first call/))

    await page.evaluate(() => (location.hash = '/home'))
    await has('Place one call')
    await composer().click()
    await page.keyboard.type('broken')
    await page.keyboard.press('Enter')
    check('an AI failure offers a way on', (await has("Today's credit limit is used up.")) && (await button('Set it up without AI').isVisible()))
  } catch (e) {
    check(`finished: ${(e as Error).message.slice(0, 500)}`, false)
    await page.screenshot({ path: `shots/${name}-stuck.png` })
  }
  check(`no console errors ${problems.join(' | ')}`, !problems.length)
  await context.close()
}
/** The switchboard on the home page. It plays by tap and never reaches the server for anything but its health. */
async function demo(name: string, width: number, height: number, still: boolean) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: still ? 'reduce' : 'no-preference' })
  const page = await context.newPage()
  page.setDefaultTimeout(9000)
  const sent = await setup(page, true)
  const heard: string[] = [], problems: string[] = []
  page.on('request', (r) => r.url().includes('/voice/') && heard.push(r.url()))
  page.on('pageerror', (e) => problems.push(e.message))
  const check = (what: string, ok: unknown) => (ok || failures++, console.log(ok ? 'PASS' : 'FAIL', name, what))
  const has = (text: string | RegExp) => page.getByText(text).first().waitFor().then(() => true, () => false)
  try {
    await page.goto(url)
    const hear = page.getByRole('button', { name: 'Hear the call' })
    await hear.waitFor()
    check('the ask box is on the first screen', await page.getByRole('textbox').first().evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight))
    check('it is labelled a sample', await has('A recorded sample with a made-up shop. No phone rings.'))
    await page.screenshot({ path: `shots/${name}-home.png` })
    await page.screenshot({ path: `shots/${name}-home-full.png`, fullPage: true })
    // By keyboard alone: the arrows move the cord, Enter plays.
    await page.getByRole('radio', { name: 'SSD' }).focus()
    await page.keyboard.press('ArrowRight')
    check('an arrow key picks the next sample', await page.getByRole('radio', { name: 'Bike service' }).isChecked())
    await hear.focus()
    await page.keyboard.press('Enter')
    check('the conversation appears', await page.locator('.tc-hear-caption').filter({ hasText: 'Namaste, main Trunk Call app se' }).waitFor({ state: 'attached' }).then(() => true, () => false))
    await page.waitForTimeout(1200)
    check('the recording plays', heard.length > 0)
    await page.screenshot({ path: `shots/${name}-board.png` })
    await page.getByRole('button', { name: 'Pause' }).click()
    check('it can be paused', await page.getByRole('button', { name: 'Resume' }).waitFor().then(() => true, () => false))
    const price = page.locator('#result').getByRole('button', { name: '₹950' })
    await price.focus()
    await page.keyboard.press('Enter')
    check('tapping a price shows the words', await page.locator('#result mark').first().innerText().then((x) => x === '950 lagega', () => false))
    await page.locator('#result').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `shots/${name}-result.png` })
    check('nothing spills sideways', await page.evaluate(() => [...document.querySelectorAll('main, body')].every((e) => e.scrollWidth <= e.clientWidth + 1)))
    check(`it asked the server for nothing else: ${[...new Set(sent.map((x) => x.path))]}`, sent.every((x) => x.path === 'health'))
    check('it saved nothing', !(await page.evaluate(() => JSON.parse(localStorage.getItem('trunkcall.v2') ?? '{}').jobs?.length)))
  } catch (e) {
    check(`finished: ${(e as Error).message.slice(0, 300)}`, false)
  }
  check(`no errors ${problems.join(' | ')}`, !problems.length)
  await context.close()
}
/** The moving cord, seen as people see it. */
async function moving() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  await page.goto(url)
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'shots/live-1-home.png' })
  await page.evaluate(() => (location.hash = '/how'))
  await page.getByRole('button', { name: 'Hear a sample call' }).first().click()
  await page.getByRole('button', { name: 'Approve and hear the calls' }).click()
  await page.waitForTimeout(6500)
  await page.screenshot({ path: 'shots/live-2-calling.png' })
  await page.close()
}
await Promise.all([moving(), demo('phone390', 390, 844, false), demo('tablet820', 820, 1180, true), demo('desk1440', 1440, 900, false), run('desktop', 1440, 900), run('tablet', 820, 1180), run('phone', 390, 844)])
await browser.close()
console.log(failures ? `${failures} FAILED` : 'all passed')
process.exit(failures ? 1 : 0)
