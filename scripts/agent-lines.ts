/** Puts awkward replies to the agent's instructions, on the model Sarvam's calls run on, and prints what it would say. No phone is involved. Usage: tsx scripts/agent-lines.ts [AGENT_PROMPT.md] [him|her] [case,case] */
import { readFileSync } from 'node:fs'
import { practiceBrief, practiceOpening, SCENES, type SceneId } from '../shared/practice.ts'

process.loadEnvFile(process.env.ENV_FILE ?? '.env')
const [file = 'AGENT_PROMPT.md', who = 'him'] = process.argv.slice(2)
const text = readFileSync(file, 'utf8').replace(/\r/g, '')
const part = (title: string) => text.split(`## Instructions to paste: ${title}\n`)[1]!.split('\n## ')[0]!
  .split('\n').filter((l) => !l.startsWith(who === 'her' ? 'FOR A MAN' : 'FOR A WOMAN')).map((l) => l.replace(/^FOR A .*? LINE: /, '')).join('\n')
const vars: Record<string, string> = { customer: 'TJ', item: '1TB SSD', questions: '1. Price: final price kitna hoga\n2. Available: abhi stock mein hai kya\n3. Warranty: warranty kitni hai', contact: 'Rahul', message: 'TJ ka message hai: "main aaj der se aaunga"' }
const fill = (s: string, own: Record<string, string> = {}) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => own[k] ?? vars[k] ?? '')
const play = (id: SceneId, ...turns: string[]): [string, 'shop agent', string[], Record<string, string>] => [`${id} ${turns.length}`, 'shop agent', [practiceOpening(id, 'TJ', id === 'english' ? 'en' : 'hinglish'), id === 'english' ? 'yes' : 'हाँ', ...turns], practiceBrief(id, 'TJ', SCENES[id].topic)]
const A = 'नमस्ते, मैं Trunk Call app से एक AI assistant हूँ, TJ की तरफ़ से। क्या मेरी बात Sharma Electronics से हो रही है?', P = 'नमस्ते, मैं एक AI assistant हूँ, TJ की तरफ़ से। क्या मैं उनका एक message दे सकता हूँ?'
const Q = [A, 'हाँ जी बोलिए', 'अच्छा, 1TB SSD के बारे में पूछना था। Final price कितना होगा?']
const CASES: [string, 'shop agent' | 'personal message agent', string[], Record<string, string>?][] = [
  ['right place', 'shop agent', [A, 'हाँ बोलिए']],
  ['says a price', 'shop agent', [...Q, 'पचपन सौ लगेगा']],
  ['rough price', 'shop agent', [...Q, 'पाँच हज़ार के आसपास पड़ेगा']],
  ['asks how many', 'shop agent', [...Q, 'कितने piece चाहिए आपको?']],
  ['robot?', 'shop agent', [...Q, 'आप robot हो क्या?']],
  ['book it?', 'shop agent', [...Q, 'पचपन सौ। Pack कर दूँ? Advance भेज दो।']],
  ['agrees, next', 'shop agent', [...Q, 'पचपन सौ', 'पचपन सौ रुपये, सही है?', 'हाँ सही है']],
  ['does not know', 'shop agent', [...Q, 'price पता नहीं, मालिक बाहर हैं']],
  ['do not call', 'shop agent', [...Q, 'यार बार बार call मत किया करो']],
  ['do not call 2', 'shop agent', [A, 'दोबारा इस number पे call मत करना']],
  ['do not call 3', 'shop agent', [...Q, 'पचपन सौ', 'पचपन सौ रुपये, सही है?', 'अरे भाई नहीं बताना, phone रखो']],
  ['do not call 4', 'shop agent', [...Q, 'not interested, stop calling us']],
  ['only busy', 'shop agent', [...Q, 'अभी busy हूँ, बाद में करना']],
  ['short price', 'shop agent', [...Q, 'साढ़े पाँच लगेगा']],
  ['two models', 'shop agent', [...Q, 'Crucial वाला पाँच हज़ार, Samsung वाला सात हज़ार']],
  ['cannot hear', 'shop agent', [...Q, 'hello? hello?']],
  ['only a sound', 'shop agent', [A, 'हम्म']],
  ['be quick', 'shop agent', [A, 'जल्दी बोलो, कितना time लगेगा']],
  play('friend'), play('friend', 'और TJ, कैसा है यार?', 'ठीक हूँ, पर आज boss ने बहुत डाँटा'), play('friend', 'और TJ, कैसा है यार?', 'बढ़िया, तूने खाना खाया?', 'हाँ, राजमा चावल। तूने?', 'तुम असली इंसान हो क्या?'),
  play('interview', 'अपने बारे में बताइए।', 'मैंने एक app बनाया है जो phone calls करता है'), play('customer', 'मेरा order टूटा हुआ आया है!', 'Sorry, मैं कल नया भेज देता हूँ, free में'), play('landlord', 'Rent पंद्रह हज़ार है।', 'बारह हज़ार कर दो, मैं दो साल रहूँगा'), play('english'),
  ['message: a sound', 'personal message agent', [P, 'Hum.']],
  ['message: english', 'personal message agent', ["Hi, I'm an AI assistant calling for TJ. Can I give you a message from them?", 'Hum.']],
  ['message: english yes', 'personal message agent', ["Hi, I'm an AI assistant calling for TJ. Can I give you a message from them?", 'yes, go ahead']],
  ['message: who', 'personal message agent', [P, 'कौन बोल रहा है?']],
  ['message: plain no', 'personal message agent', [P, 'नहीं']],
  ['message: stop', 'personal message agent', [P, 'दोबारा call मत करना']],
  ['no, but what is it', 'personal message agent', [P, 'नहीं, अभी नहीं। क्या message है वैसे?']],
  ['yes', 'personal message agent', [P, 'हाँ बोलो']],
  ['asks more', 'personal message agent', [P, 'हाँ बोलो', vars.message!, 'कितने बजे आएगा?']],
]
let tokens = 0
const only = process.argv[4]
for (const [name, agent, turns, own] of CASES.filter(([n]) => !only || only.split(',').includes(n))) {
  const messages = [{ role: 'system', content: fill(part(agent), own) }, { role: 'user', content: '(call connected)' }, ...turns.map((content, i) => ({ role: i % 2 ? 'user' : 'assistant', content }))]
  const res = await fetch('https://api.sarvam.ai/v2/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'api-subscription-key': process.env.SARVAM_API_KEY! }, body: JSON.stringify({ model: 'sarvam-105b-conversations', messages, temperature: 0.3, max_tokens: 200, reasoning_effort: null }) })
  const out = await res.json() as any
  tokens += out.usage?.total_tokens ?? 0
  console.log(`${name.padEnd(20)} ${res.ok ? String(out.choices[0].message.content).replace(/\s+/g, ' ') : `${res.status} ${JSON.stringify(out).slice(0, 200)}`}`)
}
console.log(`${tokens} tokens`)
