// Real screens of the site, with a made-up request. Nothing is sent anywhere: every /api answer is faked.
import { chromium } from '../node_modules/playwright-core/index.mjs'
const b = await chromium.launch({ channel: 'msedge' })
const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 })
await p.clock.setFixedTime(new Date('2026-12-26T12:00:00+05:30'))
await p.route('**/api/**', (r) => r.fulfill({ json: { live: true, calls: true, places: 'google', spentToday: 0, cap: 25, callsToday: 0, callCap: 6 } }))
const U = 'http://localhost:8791'
await p.goto(U); await p.waitForTimeout(1200)
const box = p.locator('.astryx-chat-composer').first(); console.log('composer', await box.boundingBox())
await box.screenshot({ path: 'cap/composer.png' })
const input = p.getByRole('textbox').first(); console.log('input', await input.boundingBox(), await input.evaluate((e) => { const s = getComputedStyle(e); return [s.fontSize, s.fontFamily, s.color, s.paddingLeft, s.lineHeight] }))
await input.fill('Dentist appointment'); await p.waitForTimeout(300); await box.screenshot({ path: 'cap/composer-full.png' })
await p.evaluate(() => {
  const q = (id, label, kind, hi) => ({ id, label, kind, hi, en: hi })
  const shops = ['Sample Dental Clinic', 'Sample Smile Care'].map((name, i) => ({ id: 's' + i, name, phone: '+91900000000' + i, picked: true, status: 'new', lines: [], answer: {} }))
  localStorage['trunkcall.v2'] = JSON.stringify({ jobs: [{ id: 'v1', what: 'Dentist appointment', search: '', place: '', count: 3, createdAt: new Date().toISOString(), questions: [q('t', 'Time', 'time', 'kal kis time appointment mil sakta hai'), q('f', 'Fee', 'money', 'consultation fee kitni hai')], shops }], tasks: [], memories: [], log: [], settings: { code: 'x', lang: 'hinglish', voice: 'off' } })
})
await p.goto(U + '/#/requests/v1'); await p.reload(); await p.waitForTimeout(1000)
await p.screenshot({ path: 'cap/approve-page.png' })
for (const b of await p.getByRole('button').all()) { const n = (await b.innerText().catch(() => '')).trim(); if (/Approve/.test(n)) console.log(n, await b.boundingBox()) }
await b.close()
