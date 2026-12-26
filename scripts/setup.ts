/** Fills in what a computer can, then says what only the owner can do. Never prints a secret, never goes online. */
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { NEED } from '../server/calls.ts'
import { dialable } from '../shared/core.ts'

let text = existsSync('.env') ? readFileSync('.env', 'utf8') : ''
const before = text
const get = (k: string) => (text.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1] ?? '').trim()

// Add settings that are not there yet. Lines that exist are never changed.
const lines = readFileSync('.env.example', 'utf8').split(/\r?\n/)
let note: string[] = []
const add: string[] = []
for (const l of lines) {
  const k = l.match(/^([A-Z_]+)=/)?.[1]
  if (!k) { note = l.startsWith('#') ? [...note, l] : []; continue }
  if (!new RegExp(`^${k}=`, 'm').test(text)) add.push(...note, l)
  note = []
}
if (add.length) text = `${text.trimEnd()}${text.trim() ? '\n\n' : ''}${add.join('\n')}\n`
if (!get('CALL_CODE')) text = text.replace(/^CALL_CODE=.*$/m, `CALL_CODE=${randomBytes(12).toString('hex')}`)
if (text !== before) writeFileSync('.env', text)

const missing = NEED.filter((k) => !get(k))
const only = get('CALL_ONLY').split(',').map((n) => dialable(n)).filter(Boolean)
const say = (ok: boolean, yes: string, no: string) => console.log(ok ? `  ready    ${yes}` : `  to do    ${no}`)
console.log(text === before ? '\n.env is unchanged.\n' : '\n.env updated. Settings you already had were kept.\n')
say(!!get('SARVAM_API_KEY'), 'Understanding requests, and voices', 'Add SARVAM_API_KEY from dashboard.sarvam.ai')
say(!!get('GOOGLE_MAPS_API_KEY'), 'Shop search with Google', 'Add GOOGLE_MAPS_API_KEY. Until then trunkcall finds few shops.')
say(!missing.length, 'Real phone calls', `Real calls are off. Follow AGENT_PROMPT.md, then add ${missing.join(', ')}`)
say(!!only.length, 'Calls can only reach your test numbers', 'Put your own number in CALL_ONLY before the first real call.')
console.log('\nRestart trunkcall after changing .env.\n')
