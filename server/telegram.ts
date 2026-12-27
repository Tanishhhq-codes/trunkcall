/** A free way to prove a phone number: the visitor shares it with our Telegram bot, which answers with a code to type on the site. */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import { dialable } from '../shared/core.ts'
import { UserError } from './error.ts'
import { addWithin, day, get, hidden, remove, set } from './store.ts'

const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() ?? ''
export const telegramReady = () => !!token()
/** Telegram sends this back with every message, so nobody else can pretend to be it. */
export const hookSecret = () => createHash('sha256').update(`trunkcall webhook ${token()}`).digest('hex')
export async function telegram(method: string, body: object = {}): Promise<any> {
  const res = await fetch(`https://api.telegram.org/bot${token()}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) }).catch(() => undefined)
  const out: any = await res?.json().catch(() => undefined)
  if (!out?.ok) {
    console.error('telegram', method, res?.status)
    throw new UserError('Telegram did not answer. Try again in a moment.', 502)
  }
  return out.result
}
let link = ''
export const botLink = async () => (link ||= `https://t.me/${(await telegram('getMe')).username}?start=code`)

const MINUTES = 10
const codeKey = (phone: string) => `tgcode:${hidden(phone)}`
/** One message from Telegram. What this returns is the bot's reply. */
export async function hook(secret: unknown, update: any): Promise<object> {
  const [a, b] = [Buffer.from(String(secret ?? '')), Buffer.from(hookSecret())]
  if (!telegramReady() || a.length !== b.length || !timingSafeEqual(a, b)) throw new UserError('Not found', 404)
  const m = update?.message
  if (m?.chat?.type !== 'private') return {}
  const say = (text: string, reply_markup: object = { remove_keyboard: true }) => ({ method: 'sendMessage', chat_id: m.chat.id, text, reply_markup })
  if (!m.contact) return say('trunkcall needs to know a number is yours before it calls someone for you. Tap the button below to share your number. You get a code to type on the site.', { keyboard: [[{ text: 'Share my number', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true })
  // Anyone can forward a friend's contact card. Only a person's own card carries their own id.
  if (!m.from?.id || m.contact.user_id !== m.from.id) return say('That is someone else’s contact. Use the “Share my number” button to share your own.')
  // Telegram may leave out the plus, and a foreign number must not then pass for an Indian one.
  const phone = dialable(`+${String(m.contact.phone_number ?? '').replace(/\D/g, '')}`)
  if (!phone) return say('trunkcall works with Indian mobile numbers only for now.')
  if (!(await addWithin(`tgcodes:${day()}:${hidden(phone)}`, 1, 5))) return say('That is enough codes for this number today.')
  const code = String(randomInt(100_000, 1_000_000))
  await set(codeKey(phone), code, MINUTES * 60)
  return say(`Your trunkcall code is ${code}. Type it on the site within ${MINUTES} minutes. Never give it to anyone: they could place calls as you.`)
}
/** True once for the right code. Five tries for each code. */
export async function codeRight(phone: string, typed: string) {
  const code = await get<string>(codeKey(phone))
  if (!code || !(await addWithin(`tgtries:${hidden(phone + code)}`, 1, 5, MINUTES * 60)) || typed.trim() !== code) return false
  await remove(codeKey(phone))
  return true
}
