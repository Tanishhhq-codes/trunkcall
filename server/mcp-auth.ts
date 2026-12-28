/**
 * Signing in to the MCP server. A tester gives the owner's invite code and proves their own number once; after that Claude, Codex or another
 * AI app holds a token for them. This is OAuth 2.1 with PKCE and dynamic client registration, which is what those apps ask for.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import express, { Router, type NextFunction, type Request, type Response } from 'express'
import { dialable } from '../shared/core.ts'
import { personName } from '../shared/party.ts'
import { callsReady } from './calls.ts'
import { UserError } from './error.ts'
import { codeFor, otpRight } from './open.ts'
import { addWithin, claim, get, hidden, lasting, remove, set } from './store.ts'

const env = (k: string) => process.env[k]?.trim() ?? ''
const HOUR = 3600, MONTH = 30 * 86_400, YEAR = 365 * 86_400
/** On only when the owner has set an invite code, calling works and limits are remembered. */
export const mcpReady = () => env('MCP_INVITE').length >= 8 && callsReady() && lasting()
const seats = () => { const n = Number(env('MCP_TESTERS') || 10); return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0 }
const sha = (s: string) => createHash('sha256').update(s).digest()
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b))
/** A new invite code signs everyone out. */
const round = () => sha(`invite ${env('MCP_INVITE')}`).toString('hex').slice(0, 16)
const secret = () => randomBytes(32).toString('base64url')
const kept = (kind: string, value: string) => `mcp${kind}:${sha(value).toString('hex')}`

/** Someone the owner invited. Their number is kept, unlike a site visitor's, so that trunkcall can ring it when they ask. */
export interface Tester { id: string; name: string; phone: string; round: string }
async function tester(id: string | undefined): Promise<Tester | undefined> {
  const t = id ? await get<Tester>(`mcpuser:${id}`) : undefined
  return t && t.round === round() ? t : undefined
}
export const bearer = async (header: string | undefined) => { const t = /^Bearer (\S+)$/i.exec(header ?? '')?.[1]; return t ? tester(await get<string>(kept('access', t))) : undefined }
/** Who is signed in in this browser. Used only by the approval page. */
export const browser = async (req: Request) => { const c = /(?:^|; )tc_tester=([\w-]+)/.exec(req.get('cookie') ?? '')?.[1]; return c ? tester(await get<string>(kept('web', c))) : undefined }

/** The address the AI app used, so that a preview deployment works as well as the main site. */
export const base = (req: Request) => `${req.get('x-forwarded-proto')?.split(',')[0] === 'https' ? 'https' : req.protocol}://${/^[\w.:-]+$/.test(req.get('host') ?? '') ? req.get('host') : 'localhost'}`

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** A small page with no scripts. `body` is HTML, so everything from outside goes through esc() first. */
export const page = (res: Response, title: string, body: string, status = 200) => void res.status(status).set('Cache-Control', 'no-store').type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)} · trunkcall</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#17120e;color:#f6ead7;font:16px/1.5 system-ui,sans-serif}main{width:min(26rem,calc(100vw - 3rem));padding:2rem 0}h1{font-size:1.6rem;line-height:1.2;margin:0 0 1rem}label{display:block;margin:1rem 0 .3rem}input{box-sizing:border-box;width:100%;padding:.7rem;font:inherit;color:inherit;background:#241c15;border:1px solid #6b5843;border-radius:.5rem}button,.b{display:inline-block;margin:1.2rem .5rem 0 0;padding:.7rem 1.1rem;font:inherit;font-weight:600;border:0;border-radius:.5rem;background:#f5a524;color:#17120e;text-decoration:none;cursor:pointer}.no{background:#3a2e23;color:inherit}:focus-visible{outline:3px solid #fff;outline-offset:2px}small,.q{color:#cdbca3}.e{color:#ffb4a0}li{margin:.3rem 0}
</style><main><h1>${esc(title)}</h1>${body}</main></html>`)
export { esc }

interface Client { id: string; name: string; redirects: string[] }
/** What the sign-in is for: an AI app waiting for its code, or one approval page. */
interface Pending { client?: Client; redirect?: string; state?: string; challenge?: string; approve?: string; /** Set once the invite code was right. */ phone?: string; name?: string }
const LOOP = ['localhost', '127.0.0.1', '[::1]']
function address(v: unknown): URL | undefined {
  try {
    const u = new URL(String(v))
    return !u.hash && !u.username && (u.protocol === 'https:' || (u.protocol === 'http:' && LOOP.includes(u.hostname))) ? u : undefined
  } catch { return undefined }
}
/** Exactly as registered, except that an app on your own computer may pick any port. */
const allowed = (c: Client, to: string) => c.redirects.some((r) => {
  if (r === to) return true
  const [a, b] = [address(r), address(to)]
  return !!a && !!b && LOOP.includes(a.hostname) && a.protocol === b.protocol && a.hostname === b.hostname && a.pathname === b.pathname && a.search === b.search
})

const ask = (res: Response, id: string, p: Pending, error = '') => page(res, 'Connect trunkcall', `${error && `<p class="e" role="alert">${esc(error)}</p>`}
<p>${p.client ? `<b>${esc(p.client.name)}</b> wants to place phone calls for you. After this you go back to <b>${esc(new URL(p.redirect!).host)}</b>. If you did not start this, close the page.` : 'Sign in to see the call that is waiting for your yes.'}</p>
<form method="post" action="/oauth/start"><input type="hidden" name="id" value="${id}">
<label for="i">Invite code</label><input id="i" name="invite" type="password" autocomplete="off" required>
<label for="n">Your name, said on every call</label><input id="n" name="name" maxlength="30" autocomplete="given-name" required>
<label for="p">Your Indian mobile number</label><input id="p" name="phone" type="tel" autocomplete="tel" required>
<button>Continue</button></form>
<p><small>This is an invited test. Calls are real and ring real phones. trunkcall keeps your name and number for up to 30 days so it can ring you. Ask for a friend's agreement before you call them.</small></p>`, error ? 400 : 200)
const askCode = (res: Response, id: string, bot?: string, error = '') => page(res, 'Prove it is your number', `${error && `<p class="e" role="alert">${esc(error)}</p>`}
${bot ? `<p>Open our Telegram bot, tap <b>Share my number</b>, and type the code it gives you here.</p><a class="b no" href="${esc(bot)}" target="_blank" rel="noreferrer">Open Telegram</a>` : '<p>We sent you a text message with a code.</p>'}
<form method="post" action="/oauth/finish"><input type="hidden" name="id" value="${id}"><label for="c">Code</label><input id="c" name="code" inputmode="numeric" autocomplete="one-time-code" required><button>Connect</button></form>`, error ? 400 : 200)

const PENDING = 20 * 60
/** Starts a sign-in for the approval page and returns where to go. */
export async function signInFor(approval: string) {
  const id = secret()
  await set(`mcpask:${id}`, { approve: approval } satisfies Pending, PENDING)
  return `/oauth/sign-in?id=${id}`
}
const pending = async (id: unknown) => {
  const p = typeof id === 'string' && /^[\w-]{43}$/.test(id) ? await get<Pending>(`mcpask:${id}`) : undefined
  if (!p) throw new UserError('This sign-in has expired. Start again from your AI app.', 400)
  return { id: id as string, p }
}
/** Gives out both tokens. The first lasts an hour, the second a month. */
async function tokens(user: string, client: string) {
  const access_token = secret(), refresh_token = secret()
  await set(kept('access', access_token), user, HOUR)
  await set(kept('refresh', refresh_token), { user, client }, MONTH)
  const t = await get<Tester>(`mcpuser:${user}`)
  if (t) await set(`mcpuser:${user}`, t, MONTH)
  return { access_token, token_type: 'Bearer', expires_in: HOUR, refresh_token, scope: 'calls' }
}

export const signIn = Router()
const on = (_req: Request, res: Response, next: NextFunction) => (mcpReady() ? next() : void res.status(404).json({ error: 'Not found' }))
signIn.use(['/oauth', '/.well-known/oauth-protected-resource', '/.well-known/oauth-authorization-server'], on)
signIn.use('/oauth', express.urlencoded({ extended: false, limit: '20kb' }), express.json({ limit: '20kb' }), async (req, res, next) => {
  if (req.method === 'POST' && !(await addWithin(`mcpin:${Math.floor(Date.now() / 600_000)}:${hidden(`${req.path} ${req.ip ?? ''}`)}`, 1, req.path === '/start' || req.path === '/finish' ? 20 : 300, 700))) return void res.status(429).json({ error: 'slow_down', error_description: 'Too many tries. Wait ten minutes.' })
  next()
})
signIn.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'], (req, res) => void res.json({ resource: `${base(req)}/mcp`, authorization_servers: [base(req)], scopes_supported: ['calls'], bearer_methods_supported: ['header'], resource_name: 'trunkcall' }))
signIn.get('/.well-known/oauth-authorization-server', (req, res) => {
  const b = base(req)
  res.json({ issuer: b, authorization_endpoint: `${b}/oauth/authorize`, token_endpoint: `${b}/oauth/token`, registration_endpoint: `${b}/oauth/register`, response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['calls'] })
})
signIn.post('/oauth/register', async (req, res) => {
  const redirects = (Array.isArray(req.body?.redirect_uris) ? req.body.redirect_uris : []).slice(0, 10).map(String)
  if (!redirects.length || !redirects.every((r: string) => r.length < 500 && address(r))) return void res.status(400).json({ error: 'invalid_redirect_uri', error_description: 'Use https, or http on localhost.' })
  const c: Client = { id: randomBytes(16).toString('hex'), name: String(req.body.client_name ?? '').trim().slice(0, 60) || 'An AI app', redirects }
  await set(`mcpclient:${c.id}`, c, YEAR)
  res.status(201).json({ client_id: c.id, client_name: c.name, redirect_uris: redirects, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: 'calls' })
})
signIn.get('/oauth/authorize', async (req, res) => {
  const q = req.query as Record<string, unknown>
  const c = typeof q.client_id === 'string' && /^[0-9a-f]{32}$/.test(q.client_id) ? await get<Client>(`mcpclient:${q.client_id}`) : undefined
  const redirect = typeof q.redirect_uri === 'string' ? q.redirect_uri : ''
  // Until both are known to be right, nobody is sent anywhere.
  if (!c || !address(redirect) || !allowed(c, redirect)) return page(res, 'This link is not right', '<p>Remove trunkcall from your AI app, add it again, and connect.</p>', 400)
  if (q.response_type !== 'code' || q.code_challenge_method !== 'S256' || typeof q.code_challenge !== 'string' || !/^[\w-]{43}$/.test(q.code_challenge)) {
    const to = new URL(redirect)
    to.searchParams.set('error', 'invalid_request')
    if (typeof q.state === 'string') to.searchParams.set('state', q.state)
    return void res.redirect(302, to.href)
  }
  const id = secret(), p: Pending = { client: c, redirect, challenge: q.code_challenge, ...(typeof q.state === 'string' && { state: q.state.slice(0, 4000) }) }
  await set(`mcpask:${id}`, p, PENDING)
  ask(res, id, p)
})
signIn.get('/oauth/sign-in', async (req, res) => { const { id, p } = await pending(req.query.id); ask(res, id, p) })
signIn.post('/oauth/start', async (req, res) => {
  const { id, p } = await pending(req.body.id)
  const name = personName(req.body.name), phone = dialable(String(req.body.phone ?? ''))
  if (!same(String(req.body.invite ?? '').trim(), env('MCP_INVITE'))) return ask(res, id, p, 'That invite code is not right.')
  if (!name) return ask(res, id, p, 'Give your name in letters only.')
  if (!phone) return ask(res, id, p, 'Enter a full Indian mobile number.')
  const { bot } = await codeFor(phone)
  await set(`mcpask:${id}`, { ...p, name, phone }, PENDING)
  askCode(res, id, bot)
})
signIn.post('/oauth/finish', async (req, res) => {
  const { id, p } = await pending(req.body.id)
  if (!p.phone || !p.name) return ask(res, id, p, 'Start with the invite code.')
  if (!(await otpRight(p.phone, String(req.body.code ?? '').trim()))) return askCode(res, id, (await codeFor(p.phone).catch(() => ({ bot: undefined }))).bot, 'That code is not right. Check it, or ask the bot for a new one.')
  const user = hidden(p.phone), seat = `mcpseat:${round()}:${user}`
  if (await claim(seat, true, YEAR) && !(await addWithin(`mcpseats:${round()}`, 1, seats(), YEAR))) {
    await remove(seat)
    return page(res, 'The test is full', '<p>Every tester place is taken. Ask the person who invited you.</p>', 403)
  }
  await set(`mcpuser:${user}`, { id: user, name: p.name, phone: p.phone, round: round() } satisfies Tester, MONTH)
  await remove(`mcpask:${id}`)
  const web = secret()
  await set(kept('web', web), user, MONTH)
  res.cookie('tc_tester', web, { httpOnly: true, sameSite: 'lax', secure: base(req).startsWith('https'), maxAge: MONTH * 1000, path: '/mcp' })
  if (p.approve) return void res.redirect(303, `/mcp/approve/${p.approve}`)
  const code = secret(), to = new URL(p.redirect!)
  await set(kept('code', code), { user, client: p.client!.id, redirect: p.redirect, challenge: p.challenge }, 120)
  to.searchParams.set('code', code)
  if (p.state !== undefined) to.searchParams.set('state', p.state)
  res.redirect(303, to.href)
})
signIn.post('/oauth/token', async (req, res) => {
  const b = req.body ?? {}, no = (error: string) => void res.status(400).json({ error })
  res.set('Cache-Control', 'no-store')
  const value = String((b.grant_type === 'refresh_token' ? b.refresh_token : b.code) ?? '')
  if (b.grant_type === 'authorization_code') {
    const c = await get<{ user: string; client: string; redirect: string; challenge: string }>(kept('code', value))
    if (!c || c.client !== b.client_id || c.redirect !== b.redirect_uri || !same(sha(String(b.code_verifier ?? '')).toString('base64url'), c.challenge)) return no('invalid_grant')
    if (!(await claim(kept('spent', value), true, 600)) || !(await tester(c.user))) return no('invalid_grant')
    return void res.json(await tokens(c.user, c.client))
  }
  if (b.grant_type === 'refresh_token') {
    const r = await get<{ user: string; client: string }>(kept('refresh', value))
    if (!r || r.client !== b.client_id || !(await tester(r.user)) || !(await claim(kept('spent', value), true, MONTH))) return no('invalid_grant')
    await remove(kept('refresh', value))
    return void res.json(await tokens(r.user, r.client))
  }
  no('unsupported_grant_type')
})
// People see a page here, and AI apps see OAuth's own error shape.
signIn.use('/oauth', (e: Error & { status?: number }, req: Request, res: Response, _next: NextFunction) => {
  const status = e.status ?? 500, why = e.status ? e.message : 'Something went wrong. Please try again.'
  if (!e.status) console.error(e)
  if (req.path === '/token' || req.path === '/register') return void res.status(status).json({ error: status < 500 ? 'invalid_request' : 'server_error', error_description: why })
  page(res, 'That did not work', `<p>${esc(why)}</p>`, status)
})
