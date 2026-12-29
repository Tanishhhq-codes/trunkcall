import compression from 'compression'
import express, { type NextFunction, type Request, type Response } from 'express'
import { existsSync, readFileSync } from 'node:fs'
import { cleanMessage, cleanPlan, dialable, onlyHeardBack, type Line } from '../shared/core.ts'
import { tongueOf } from '../shared/tongues.ts'
import { voiceOf } from '../shared/voices.ts'
import { isCurrency } from '../shared/money.ts'
import { personResult } from '../shared/person.ts'
import { agentVoices, approve, approvePerson, callCap, callsReady, callUntil, checkCall, guard, linesFree, NEED, personReady, placeCall, placedToday } from './calls.ts'
import { contacts, removeContact, saveContact } from './contacts.ts'
import { chat } from './chat.ts'
import { join, leave, look, open, ring, sendCode, tryMode } from './party.ts'
import { proveCaller, publicState, ringNow, sendCallerCode, setOpen, ticket, watch } from './open.ts'
import { findPlaces } from './places.ts'
import { asked, currencyOf, plan, readTalk } from './read.ts'
import { cap, prime, speak, spent, transcribe, translate, UserError, visitor } from './sarvam.ts'
import { exampleOf } from '../shared/examples.ts'
import { addWithin, day, get, hidden, lasting, limitsOff, lookAtFunds, set } from './store.ts'
import { hook } from './telegram.ts'
import { mcp } from './mcp.ts'
import { mcpInvite, mcpReady, signIn } from './mcp-auth.ts'

// trunkcall can share the key of the project it sits inside.
const env = ['.env', '../.env'].find((f) => existsSync(f))
if (env) process.loadEnvFile(env)
const prod = process.env.NODE_ENV === 'production'

const app = express()
app.disable('x-powered-by')
// Behind a host's proxy every visitor would otherwise share one address, and one rate limit.
if (process.env.TRUST_PROXY) app.set('trust proxy', 1)
app.use(compression())
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY' })
  if (prod) res.set({ 'Content-Security-Policy': "default-src 'self'; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'", 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=(self)' })
  next()
})
app.use('/api', express.json({ limit: '4mb' }), (req, _res, next) => ((req.body ??= {}), next()))

app.use(['/api', '/mcp'], async (_req, _res, next) => (await lookAtFunds(), next()))

// Claude, Codex and other AI apps connect here. Open to anyone who proves their number, unless MCP_INVITE says otherwise.
app.use(signIn)
app.use(mcp)

/** Requests one address may make in ten minutes. Raise it only on your own computer, for the evaluation. */
const RATE = () => (limitsOff() ? 1000 : process.env.VERCEL ? 60 : Number(process.env.RATE_PER_10_MIN || 60))
app.use('/api', async (req, res, next) => {
  if (req.method !== 'POST' || req.path === '/call/status' || req.path === '/try/look' || req.path === '/public/watch' || req.path === '/public/telegram') return next()
  const who = hidden(req.ip ?? '')
  if (!(await addWithin(`rate:${Math.floor(Date.now() / 600_000)}:${who}`, 1, RATE(), 700))) return void res.status(429).json({ error: 'That is a lot of requests. Wait ten minutes and try again.' })
  visitor.run(who, next)
})

/** What the site has used and how it is set up. For the site admin only. */
const usage = async () => ({ spentToday: await spent(), cap: cap(), callsMissing: NEED.filter((k) => !process.env[k]?.trim()).length, callsToday: await placedToday(), callCap: callCap(), places: process.env.GOOGLE_MAPS_API_KEY ? 'google' : process.env.TOMTOM_API_KEY ? 'tomtom' : 'osm' })
app.post('/api/usage', async (req, res) => {
  guard(req.body.code)
  res.json(await usage())
})
// Anyone can read this on the public site, so usage is added only on the admin's own computer.
app.get('/api/health', async (_req, res) => {
  // Kept for a few seconds by the host, so a crowd arriving together asks this server once.
  if (process.env.VERCEL) res.set('Cache-Control', 'public, max-age=0, s-maxage=10')
  res.json({ ok: true, live: !!process.env.SARVAM_API_KEY, calls: callsReady(), until: callUntil(), lasting: lasting(), personal: personReady(), voices: { shop: Object.keys(agentVoices('shop')), person: Object.keys(agentVoices('person')) }, public: await publicState(), mcp: mcpReady() ? (mcpInvite() ? 'invite' : 'open') : 'off', try: tryMode(), ...(process.env.VERCEL ? {} : await usage()) })
})

app.post('/api/plan', async (req, res) => {
  const said = String(req.body.text ?? '').trim().slice(0, 600)
  if (!said) throw new UserError('Tell trunkcall what you need.')
  const notes = (Array.isArray(req.body.notes) ? req.body.notes : []).slice(0, 12).map((n: unknown) => String(n).slice(0, 200))
  // The examples on the site are read once a day for everyone, not once for each visitor.
  const example = !notes.length && req.body.today === day() ? exampleOf(said) : undefined, kept = `example:${day()}:${example}`
  const raw = (example && (await get<Awaited<ReturnType<typeof plan>>>(kept))) || (await plan(said, req.body.today, notes))
  if (example && (raw?.job || raw?.message)) await set(kept, raw, 86_400)
  if (raw && raw.needsCall === false) raw.job = null
  const message = cleanMessage(raw?.message, said)
  // A personal message is never also a call to a shop.
  if (message) raw.job = null
  const named = String(raw?.job?.currency ?? '').toUpperCase()
  res.json({ ...cleanPlan(raw), currency: isCurrency(named) ? named : currencyOf(req.body.currency), message, search: String(raw?.job?.search ?? '').slice(0, 80) })
})

/** Small talk and questions around a call. It can only talk; nothing it says rings a phone. */
app.post('/api/chat', async (req, res) => void res.json(await chat({ text: req.body.text, before: req.body.before, now: req.body.now })))

/** Reads a conversation so far: what is proven, how it ended, and what to say next. For a real call the words come from the phone service, never from the browser. */
app.post('/api/read', async (req, res) => {
  const id = req.body.call
  if (id !== undefined) guard(req.body.code)
  const real = id === undefined ? undefined : await checkCall(String(id))
  if (real && real.state !== 'ended') throw new UserError('That call has no transcript yet.', 409)
  const questions = real ? real.placed.questions : asked(req.body.questions)
  const what = real ? real.placed.what : String(req.body.what ?? '').trim().slice(0, 120)
  const currency = real ? 'INR' : currencyOf(req.body.currency)
  const lines: Line[] = (real ? real.lines : Array.isArray(req.body.lines) ? req.body.lines : [])
    .slice(-40)
    .flatMap((l: any) => ((l?.who === 'rova' || l?.who === 'shop') && typeof l.text === 'string' ? [{ who: l.who, text: l.text.slice(0, 500) }] : []))
  const message = real ? real.placed.message : req.body.kind === 'person' ? String(req.body.message ?? '').slice(0, 400) : undefined
  // A message that asks nothing needs no AI: their own words are the whole report.
  if (message && !questions.length) return void res.json(personResult(lines, message))
  if (!questions.length || !lines.some((l) => l.who === 'shop')) throw new UserError('Add what they said.')
  const { raw, read } = await readTalk({ what, questions, lines, currency, today: req.body.today, person: !!message || req.body.kind === 'person' })
  if (message) return void res.json(personResult(lines, message, { reply: read.answer[questions[0]!.id], outcome: read.outcome }))
  const found = real ? onlyHeardBack(read, questions, lines) : read
  // When our own words replaced the model's, its voice version must not be spoken in their place.
  if (found.lang !== 'en' && !found.asked) prime(found.say, raw?.sayVoice)
  res.json(found)
})

/** Your yes to each call. Saves exactly what will be asked and said, and returns one approval per shop, or why it cannot be called. */
app.post('/api/approve', async (req, res) => {
  guard(req.body.code)
  const questions = asked(req.body.questions)
  const what = String(req.body.what ?? '').trim().slice(0, 120)
  const shops = (Array.isArray(req.body.shops) ? req.body.shops : []).slice(0, 10)
  if (!questions.length || !what || !shops.length) throw new UserError('There is nothing to ask yet.')
  const common = { what, questions, lang: req.body.lang === 'en' ? ('en' as const) : ('hinglish' as const), name: String(req.body.name ?? '').trim().slice(0, 40), voice: String(req.body.voice ?? '') }
  const approvals = []
  for (const s of shops) approvals.push(await approve({ ...common, phone: String(s?.phone ?? ''), shop: String(s?.name ?? '').slice(0, 120) }).catch((e) => {
    if (!(e instanceof UserError)) throw e
    return { error: e.message }
  }))
  res.json({ approvals })
})
/** Your contacts for personal calls, on your own computer only. */
app.post('/api/contacts', async (req, res) => {
  guard(req.body.code)
  res.json({ contacts: req.body.save ? await saveContact(req.body.save) : typeof req.body.remove === 'string' ? await removeContact(req.body.remove) : await contacts() })
})
app.post('/api/approve/person', async (req, res) => {
  guard(req.body.code)
  const b = req.body
  res.json(await approvePerson({ contact: String(b.contact ?? ''), kind: b.kind === 'ask' ? 'ask' : 'tell', text: String(b.text ?? '').slice(0, 240), answer: b.answer === 'yesno' ? 'yesno' : 'text', lang: b.lang === 'en' ? 'en' : 'hinglish', name: String(b.name ?? '').trim().slice(0, 40), voice: String(b.voice ?? '') }))
})
app.post('/api/call', async (req, res) => {
  guard(req.body.code)
  res.json({ id: await placeCall(String(req.body.approval ?? '')) })
})
app.post('/api/call/status', async (req, res) => {
  guard(req.body.code)
  if (typeof req.body.id !== 'string') throw new UserError('Unknown call.')
  const { placed: _, ...now } = await checkCall(req.body.id)
  res.json(now)
})

/** Trying it on your own phone. No calling code: party.ts has its own checks. */
app.post('/api/try/open', async (req, res) => void res.json(await open({ host: req.body.host, text: req.body.text, lang: req.body.lang, today: req.body.today })))
app.post('/api/try/look', async (req, res) => void res.json(await look(req.body.room)))
app.post('/api/try/code', async (req, res) => { await sendCode(req.body); res.json({ sent: true }) })
app.post('/api/try/join', async (req, res) => void res.json(await join(req.body)))
app.post('/api/try/ring', async (req, res) => { await ring(req.body); res.json({ ringing: true }) })
app.post('/api/try/leave', async (req, res) => { await leave(req.body); res.json({ left: true }) })

/** Public calling, and the owner's switch for it. */
app.post('/api/public/switch', async (req, res) => void res.json(await setOpen(req.body.code, req.body.open)))
app.post('/api/public/code', async (req, res) => { res.json({ sent: true, ...(await sendCallerCode(req.body)) }) })
app.post('/api/public/prove', async (req, res) => void res.json(await proveCaller(req.body)))
/** Whether a phone line is free. People waiting for one ask this, so the host keeps the answer for a moment. */
app.get('/api/public/lines', async (_req, res) => {
  if (process.env.VERCEL) res.set('Cache-Control', 'public, max-age=0, s-maxage=4')
  res.json({ free: (await linesFree()) > 0 })
})
app.post('/api/public/ring', async (req, res) => void res.json(await ringNow(req.body, req.ip ?? '')))
app.post('/api/public/telegram', async (req, res) => void res.json(await hook(req.get('x-telegram-bot-api-secret-token'), req.body)))
app.post('/api/public/watch', async (req, res) => void res.json(await watch(req.body)))

app.post('/api/places', async (req, res) => {
  const what = String(req.body.what ?? '').trim().slice(0, 80)
  const { near, at } = req.body
  const here = Array.isArray(at) && at.length === 2 && at.every((n) => Number.isFinite(n)) ? (at as [number, number]) : undefined
  if (!what) throw new UserError('What kind of place are you looking for?')
  if (!here && !String(near ?? '').trim()) throw new UserError('Name an area or city, or use your location.')
  const found = await findPlaces(what, here ?? String(near).trim().slice(0, 80), Math.min(25, Math.max(1, Number(req.body.km) || 5)))
  // Shops you can ring come first; from where you stand, the nearest of them.
  found.places.sort((a, b) => Number(!dialable(a.phone)) - Number(!dialable(b.phone)) || (here ? (a.km ?? 99) - (b.km ?? 99) : 0))
  // The ticket proves to open.ts that this number came from a search, not from a visitor's keyboard.
  res.json(callsReady() ? { ...found, places: found.places.map((p) => { const n = dialable(p.phone); return n ? { ...p, ticket: ticket(n) } : p }) } : found)
})

app.post('/api/transcribe', async (req, res) => {
  const f = req.body.file
  if (typeof f?.data !== 'string' || typeof f?.type !== 'string') throw new UserError('No audio received.')
  res.json({ text: await transcribe(Buffer.from(f.data, 'base64'), f.type) })
})

/** One line of a call in another Indian language, to English or from it. */
app.post('/api/translate', async (req, res) => {
  const text = String(req.body.text ?? '').trim().slice(0, 500), from = tongueOf(req.body.from), to = tongueOf(req.body.to)
  if (!text || !from === !to) throw new UserError('Nothing to translate.')
  res.json({ text: await translate(text, from?.code ?? 'en-IN', to?.code ?? 'en-IN', voiceOf(req.body.voice).her) })
})

app.post('/api/speak', async (req, res) => {
  const said = String(req.body.text ?? '').trim()
  if (!said) throw new UserError('Nothing to say.')
  res.json({ audio: await speak(said, tongueOf(req.body.lang)?.code ?? (req.body.lang === 'en' ? 'en-IN' : 'hi-IN'), voiceOf(req.body.voice)) })
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))
// On Vercel the pages are plain files, prepared by scripts/vercel.ts.
if (prod && !process.env.VERCEL) {
  // Links for search engines and share previews need the full address. PUBLIC_URL wins; otherwise the address you came in on.
  const site = (req: Request) => (process.env.PUBLIC_URL?.trim() || `${req.get('x-forwarded-proto')?.split(',')[0] === 'https' ? 'https' : req.protocol}://${/^[\w.:-]+$/.test(req.get('host') ?? '') ? req.get('host') : 'localhost'}`).replace(/\/+$/, '')
  const page = readFileSync('dist/index.html', 'utf8')
  app.get(['/', '/index.html'], (req, res) => void res.set('Cache-Control', 'no-cache').type('html').send(page.replaceAll('__SITE__', site(req))))
  app.get('/robots.txt', (req, res) => void res.type('text').send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site(req)}/sitemap.xml\n`))
  app.get('/sitemap.xml', (req, res) => void res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site(req)}/</loc></url></urlset>\n`))
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y' }))
  app.use(express.static('dist', { index: false }))
}

app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type?.startsWith('entity.')) return res.status(400).json({ error: 'That request was too large or damaged.' })
  if (!err.status) console.error(err)
  res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Something went wrong. Please try again.' })
})

export default app
const port = Number(process.env.PORT ?? 8790)
if (!process.env.VERCEL) app.listen(port, () => console.log(`trunkcall ${prod ? 'live' : 'API'} on http://localhost:${port}`))
