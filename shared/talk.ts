/**
 * The talk around the answers: who is calling, "are you a robot?", "hold on", "book it now".
 * Code answers these itself, at once and free, in words that change each time. Anything that might hold an answer goes to the model.
 */
import { closingLine, langOf, missing, numbersIn, type Fact, type Found, type Job, type Lang, type Line, type Question } from './core.ts'

/** What the caption shows, and the same words for a Hindi voice. */
type Say = [text: string, voice: string]
type Then = 'ask' | 'wait' | 'next' | 'end' | 'later' | 'wrong'
interface Intent { id: string; hear: RegExp; then: Then; hi: Say[]; en: string[] }

const I = (id: string, then: Then, hear: RegExp, hi: Say[], en: string[]): Intent => ({ id, then, hear, hi, en })
/** Most pressing first: a shop that wants no calls is never asked another question. */
export const INTENTS: Intent[] = [
  I('stop', 'end', / (call|phone|fon) (mat|na|nahi) (kar\p{L}*|lag\p{L}*)|(mat|na) (call|phone) kar|(do ?n t|do not|never) (call|phone)|stop calling|not interested|(take|remove) (me|my number|this number) (off|from)|(call|phone|fon) (kar(na|wana|vana)|lagana)( \p{L}+)? band kar\p{L}*|(call|phone|fon|कॉल|फ़ोन|फोन) (करना|करवाना|लगाना) (बंद|मत)|phone rakh|rakho phone|time (waste|kharab|barbad)|pareshan mat|tang mat|nahi batana|kuch nahi bata|bakwa+s|faltu|pagal|police|complaint|कॉल मत|फ़?ोन मत|फोन मत|फोन रख|फ़ोन रख|परेशान मत|नहीं बताना|बकवास|फालतू|फ़ालतू|टाइम (वेस्ट|खराब) /u,
    [['Maaf kijiye ji, aapko pareshaan kiya. Main phone rakhta hoon.', 'माफ़ कीजिए जी, आपको परेशान किया। मैं phone रखता हूँ।']], ['I am sorry to have bothered you. I will hang up now.']),
  I('wrong', 'wrong', / (galat|wrong|rong) (number|nambar)|गलत नंबर|ग़लत नंबर|रॉन्ग नंबर /u, [], []),
  I('later', 'later', / (baad me(in)?|thodi der|phir se|dobara|kal|shaam|subah|ghant[ae]|minute|later|tomorrow|evening|बाद में|थोड़ी देर|कल|शाम|सुबह|घंटे|मिनट) (.* )?(call|phone|fon|baat|कॉल|फोन|फ़ोन|बात) (kar|lag|kij|kar\p{L}*|kij\p{L}*|lag\p{L}*|kare\p{L}*|कर\p{L}*|\p{L}+)|(call|phone) (me )?(back|later)|(abhi|main|bahut|thoda|i am|i m) (busy|bizi|byast)|abhi time nahi|gaadi chala|driving |अभी (बिज़ी|बिजी|व्यस्त|टाइम नहीं) /u, [], []),
  I('hold', 'wait', / (ek|do|ak|one|1) (minute|min|mint|second|sec)|ruk(o|iye|na|jao)?|hold (on|kar\p{L}*)|line (pe|par) rah\p{L}*|dekh ?(ke|kar|ta|ti|ne)( \p{L}+)? (bata\p{L}*|hoon|hu|do)|check kar(ke|ta|ti|ne)|let me (check|see)|wait|एक (मिनट|सेकंड)|रुक\p{L}*|देख ?(के|कर|ता|ती) \p{L}+|होल्ड /u,
    [['Ji ji, aaram se dekh lijiye. Main line par hoon.', 'जी जी, आराम से देख लीजिए। मैं line पर हूँ।'], ['Haan ji, koi jaldi nahi hai.', 'हाँ जी, कोई जल्दी नहीं है।']], ['Sure, take your time. I am on the line.', 'No hurry, please go ahead and check.']),
  I('robot', 'ask', / (robot|robo|bot|ai|machine|computer|insaan|insan|human|real person|asli|automatic|रोबोट|बॉट|मशीन|कंप्यूटर|इंसान|असली) /u,
    [['Haan ji, main AI assistant hoon, insaan nahi.', 'हाँ जी, मैं AI assistant हूँ, इंसान नहीं।'], ['Ji, sahi pehchana, AI hoon. Bas chhoti si baat poochni thi.', 'जी, सही पहचाना, AI हूँ। बस छोटी सी बात पूछनी थी।']], ['Yes, I am an AI assistant, not a person.', 'That is right, I am an AI. I just have a quick question.']),
  I('record', 'ask', / (record|recording|recorded|रिकॉर्ड\p{L}*) /u,
    [['Ji, is call mein jo baat hoti hai, wo likh kar customer ko di jaati hai.', 'जी, इस call में जो बात होती है, वो लिख कर customer को दी जाती है।']], ['Yes, what we say on this call is written down for the customer.']),
  I('source', 'ask', / (number|nambar|नंबर) (kahan|kaha|kaise|kidhar|kisne|kis ne|कहाँ|कहां|कैसे|किसने) |(where|how) did you get (my|this|the) number /u,
    [['Ji, dukaan ka number map listing se ya khud customer se milta hai.', 'जी, दुकान का number map listing से या ख़ुद customer से मिलता है।']], ['Shop numbers come from the public map listing, or from the customer.']),
  I('direct', 'ask', / (customer|unse|unka|unki|malik|party|ग्राहक|कस्टमर|उनसे|उनका) (.* )?(baat kara\p{L}*|number (do|de|bata|dijiye|bhej)\p{L}*|se baat|बात करा\p{L}*|नंबर (दो|दे|बता)\p{L}*)|(talk|speak) to (the|your) (customer|owner|boss)|(their|customer s|his|her) number /u,
    [['Unka number main nahi de sakta ji, par aapki baat unhe zaroor bata dunga.', 'उनका number मैं नहीं दे सकता जी, पर आपकी बात उन्हें ज़रूर बता दूँगा।'], ['Seedhe baat to nahi kara paunga ji, lekin sab likh kar unhe de dunga.', 'सीधे बात तो नहीं करा पाऊँगा जी, लेकिन सब लिख कर उन्हें दे दूँगा।']], ['I cannot share their number, but I will pass on everything you say.', 'I am not able to connect you, but they will get every word.']),
  I('visit', 'ask', / (dukaan|dukan|shop|showroom|clinic|workshop|yahan|yaha|दुकान|यहाँ|यहां) (.* )?(aa ?ja\p{L}*|aao|aaiye|aa ?ke|aana|visit|आ ?जा\p{L}*|आओ|आइए|आ ?के)|(aa|aake|aakar) (ke )?(dekh|le|baat)\p{L}*|(come|visit) (to )?(the|my|our)? ?(shop|store|clinic)|aa jao |आ के देख\p{L}* /u,
    [['Main AI assistant hoon ji, khud nahi aa sakta. Customer ko bata dunga.', 'मैं AI assistant हूँ जी, ख़ुद नहीं आ सकता। Customer को बता दूँगा।']], ['I am an AI assistant, so I cannot come over. I will let the customer know.']),
  I('buy', 'ask', / (order|book|booking|pack|bill|confirm|reserve|parcel|ऑर्डर|बुक|पैक|बिल) (kar|kara|bana|likh|कर|बना)\p{L}* ?(du|doon|dun|de|dein|loon|lu|dijiye|दूँ|दूं|दें|दो)?|(advance|payment|token|upi|paytm|gpay|एडवांस|पेमेंट) |(shall|should|can) i (book|order|pack|reserve) /u,
    [['Abhi order nahi kar sakta ji, ye customer hi tay karenge.', 'अभी order नहीं कर सकता जी, ये customer ही तय करेंगे।'], ['Main sirf jaankari le raha hoon ji, booking customer khud karenge.', 'मैं सिर्फ़ जानकारी ले रहा हूँ जी, booking customer ख़ुद करेंगे।']], ['I cannot place an order. The customer will decide.', 'I am only asking for details. The customer books it themselves.']),
  I('whatsapp', 'ask', / (whatsapp|whats app|watsapp|photo|catalogue|catalog|व्हाट्सएप|वॉट्सऐप|फोटो|फ़ोटो) /u,
    [['WhatsApp main nahi dekh paata ji. Yahin bata dijiye, main likh lunga.', 'WhatsApp मैं नहीं देख पाता जी। यहीं बता दीजिए, मैं लिख लूँगा।']], ['I cannot see WhatsApp. If you tell me here, I will write it down.']),
  I('english', 'ask', / (english|angrezi) (me|mein|please|main|bol\p{L}*|bat\p{L}*)|(speak|talk)( in)? english|in english /u, [['Sure, English is fine.', 'Sure, English is fine.']], ['Sure, English is fine.']),
  I('hindi', 'ask', / (hindi|हिंदी|हिन्दी) (me|mein|main|please|bol\p{L}*|bat\p{L}*|में|बोल\p{L}*)|(speak|talk)( in)? hindi|in hindi|english nahi (aati|samajh\p{L}*) /u, [['Ji bilkul, Hindi mein baat karte hain.', 'जी बिल्कुल, हिंदी में बात करते हैं।']], ['Ji bilkul, Hindi mein baat karte hain.']),
  I('who', 'ask', / (kaun|kon|kaun ho|कौन)( \p{L}+){0,4} |who (is|are|r) (this|you|calling)|(aap ?ka|tumhara|your|apna|आपका) (naam|name|shubh naam|नाम)|kahan se (bol|call|phone|baat)\p{L}*|which company|कहाँ से (बोल|बात)\p{L}* /u,
    [['Main Trunk Call app ka AI assistant hoon ji, {for} ki taraf se.', 'मैं Trunk Call app का AI assistant हूँ जी, {for} की तरफ़ से।'], ['Trunk Call app se, ji. AI assistant hoon, {for} ke liye pooch raha hoon.', 'Trunk Call app से, जी। AI assistant हूँ, {for} के लिए पूछ रहा हूँ।']], ['This is the AI assistant from the Trunk Call app, calling for {for}.', 'I am with the Trunk Call app, an AI assistant asking on behalf of {for}.']),
  I('why', 'ask', / (kya kaam|kya chahiye|kya chaiye|kya baat|kis ?liye|kis bare|kis baare|kyon phone|kyu phone|kyun call|kaise phone kiya|kaise yaad kiya|kaam bol\p{L}*|kaam bata\p{L}*|what do you (want|need)|what is this about|why are you calling|how can i help|क्या काम|क्या चाहिए|किस ?लिए|किस बारे|कैसे फोन) /u,
    [['Ji, {what} ke baare mein thodi jaankari chahiye thi.', 'जी, {what} के बारे में थोड़ी जानकारी चाहिए थी।'], ['Bas {what} ka poochna tha ji.', 'बस {what} का पूछना था जी।']], ['I just need a little information about {what}.', 'It is about {what}.']),
  I('again', 'ask', / (phir se|fir se|dobara|dubara) (bol|bat|kah|keh)\p{L}*|(kya|kia) (bola|bole|kaha|bol rahe|keh rahe)\p{L}*|(samajh|samjh|samaj) (me |mein )?(nahi|nahin)|nahi samjh\p{L}*|(awaaz|aawaz|awaz|aavaz|avaaz) (.* )?(nahi|kat|kam|saaf)|sunai nahi|(sorry|pardon|what|kya|haan kya|repeat|say that again|come again|cannot hear|can t hear|did ?n t (get|hear|understand)) $|repeat |फिर से (बोल|बता)\p{L}*|क्या (बोला|बोले|कहा)|समझ (में )?नहीं|आवाज़? नहीं|सुनाई नहीं /u,
    [['Ji, main {what} ke baare mein pooch raha tha.', 'जी, मैं {what} के बारे में पूछ रहा था।'], ['Achha, phir se bolta hoon ji. Baat {what} ki hai.', 'अच्छा, फिर से बोलता हूँ जी। बात {what} की है।']], ['Sure. I was asking about {what}.', 'Let me say that again. It is about {what}.']),
  I('unknown', 'next', / (pata nahi|pta nahi|nahi pata|malum nahi|maloom nahi|nahi malum|nahi maloom|idea nahi|(do ?n t|do not) know|no idea|not sure|पता नहीं|नहीं पता|मालूम नहीं) /u,
    [['Koi baat nahi ji.', 'कोई बात नहीं जी।'], ['Achha, chaliye koi nahi.', 'अच्छा, चलिए कोई नहीं।']], ['No problem.', 'That is all right.']),
  I('ready', 'ask', / (boliye|bolo|boliyega|bataiye|batao|kahiye|puchho|poocho|poochiye|puchiye|go ahead|tell me|yes please|बोलिए|बोलो|बताइए|बताओ|कहिए|पूछिए|पूछो) $/u,
    [['Ji, shukriya.', 'जी, शुक्रिया।'], ['Haan ji.', 'हाँ जी।']], ['Thank you.', 'Thanks.']),
  I('hello', 'ask', /^ (hello|helo|hallo|hi|hey|namaste|namaskar|ram ram|salaam|good (morning|afternoon|evening)|kaise (ho|hain)( aap)?|aap kaise (ho|hain)|how are you|हेलो|हैलो|नमस्ते|नमस्कार|कैसे (हो|हैं))( (ji|bhai|sir|madam|hello|जी))* $/u,
    [['Namaste ji.', 'नमस्ते जी।'], ['Ji, sun raha hoon.', 'जी, सुन रहा हूँ।']], ['Hello.', 'Yes, I can hear you.']),
]

/** Ways back to the question, so it never sounds like a form being read out. */
const BACK: Say[] = [['Toh {q}?', 'तो {q}?'], ['Bas ye bata dijiye, {q}?', 'बस ये बता दीजिए, {q}?'], ['Waise {q}?', 'वैसे {q}?']]
const BACK_EN = ['Could you tell me {q}?', 'So, could you say {q}?', 'I just need to know {q}.']

const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
/** Did they ask not to be called, or tell us to stop? Then the number is never dialled again. It leans towards yes: one call too few harms nobody. */
export const objects = (lines: Line[]) => lines.some((l) => l.who === 'shop' && STOP.test(` ${norm(l.text)} `))
const STOP = INTENTS.find((i) => i.id === 'stop')!.hear
/** Words that can carry an answer. A line with one is the model's to read. */
const HOLDS_ANSWER = / (stock|available|avail|warranty|guarantee|gst|rupaye|rupay|rupees|rs|price|rate|fees?|lagega|lagenge|padega|padenge|mil ?jayeg[ai]|mileg[ai]|ho ?jayeg[ai]|hota|khatam|free|pickup|delivery|baje|din|saal|mahin\p{L}*|months?|years?|days?|hours?|स्टॉक|वारंटी|रुपये|रुपए|लगेगा|पड़ेगा|मिलेगा|मिल जाएगा|हो जाएगा|खत्म|ख़त्म|बजे|दिन|साल|महीने) /u
const FILLER = /^(haan|han|ha|ji|haan ji|ji haan|achha|accha|arre|are|bhai|bhaiya|sir|madam|ok|okay|theek hai|thik hai|yes|no problem|hmm|हाँ|हां|जी|अच्छा|भाई|अरे|ठीक है|हाँ जी|हां जी)$/u
const sentences = (t: string) => t.split(/[?!।\n,;]+|\.(?=\s|$)/).map((s) => ` ${norm(s)} `).filter((s) => s.trim())
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** The first wording not yet used on this call; when all are used, they come round again. */
const fresh = <T,>(options: T[], used: (o: T) => boolean, turn: number) => options.find((o) => !used(o)) ?? options[turn % options.length]!

const OPENING = /(^| )(Kya meri baat .+ se ho rahi hai|Am I speaking with .+)\?$/
const THIS_IS = /^(haan|han|ha|ji|haan ji|ji haan|haan haan|yes|yeah|yep|yes it is|yes you are|yes speaking|speaking|this is|bilkul|sahi|haan sahi hai|(haan |ji |yes |haan ji )?(boliye|bolo|bataiye|batao|kahiye|go ahead|tell me|how can i help( you)?)|हाँ|हां|जी|हाँ जी|हां जी|जी हाँ|जी हां|बिल्कुल|(हाँ |हां |जी |हाँ जी |हां जी )?(बोलिए|बोलो|बताइए|बताओ|कहिए))$/u
const NOT_THIS = /^(nahi|nahin|no|nope|no it is not|no you are not|नहीं|नहीं जी)$/u

export interface Reply { line: string; more: boolean; lang: Lang; outcome: Found['outcome']; answer: Record<string, Fact>; intent: string }
interface Call { what: string; questions: Question[]; name: string; answer: Record<string, Fact>; lang: Lang }

/** trunkcall's reply when the shop's turn holds nothing but talk, or a plain yes or no to the one thing just asked. Null sends it to the model. */
export function talk(j: Call, lines: Line[]): Reply | null {
  const text = lines.at(-1)?.who === 'shop' ? lines.at(-1)!.text : ''
  const parts = sentences(text)
  if (!parts.length || parts.length > 4) return null
  const said = lines.filter((l) => l.who === 'rova').map((l) => l.text)
  const last = said.at(-1) ?? ''
  const open = missing(j as Pick<Job, 'questions'>, j)
  const known = langOf(text) ?? j.lang

  const has = (line: string, q: Question) => line.toLowerCase().includes(q.hi.toLowerCase()) || line.toLowerCase().includes(q.en.toLowerCase())
  // What the shop has already said it does not know is not asked again, and nothing is asked more than three times.
  const unknown = INTENTS.find((i) => i.id === 'unknown')!.hear
  const given = lines.flatMap((l, i) => (l.who === 'shop' && unknown.test(` ${norm(l.text)} `) ? [lines.slice(0, i).findLast((x) => x.who === 'rova')?.text ?? ''] : []))
  const left = (qs: Question[]) => qs.find((q) => !given.some((g) => has(g, q)) && said.filter((s) => has(s, q)).length < 3)

  // The opening asks only whether this is the right place. Yes brings the first question; no is a wrong number.
  if (OPENING.test(last)) {
    const all = norm(text).replace(/( (sir|madam|bhai|bhaiya|ji|जी|भाई))+$/u, '')
    const first = left(open)
    if (THIS_IS.test(all) && first) return { line: `${known === 'en' ? `Thank you. I am asking about ${j.what}.` : `Dhanyavaad. ${j.what} ke baare mein poochna tha.`} ${ask(first, known, said)}`, more: true, lang: known, outcome: 'answered', answer: j.answer, intent: 'right place' }
    if (NOT_THIS.test(all)) return { line: closingLine(known, 'wrong_number'), more: false, lang: known, outcome: 'wrong_number', answer: j.answer, intent: 'wrong' }
  }

  // "Haan ji" right after one yes/no question is the answer to it.
  const asked = open.filter((q) => has(last, q))
  if (asked.length === 1 && asked[0]!.kind === 'yesno' && parts.length <= 2) {
    const all = norm(text)
    const yes = /^(haan|han|haan ji|ji haan|haan haan|ha|ji|yes|yes sir|yeah|bilkul|haan hai|hai|haan bilkul|yes it is|हाँ|हां|हाँ जी|हां जी|जी|जी हाँ|जी हां|बिल्कुल|है)$/u.test(all)
    const no = /^(nahi|nahin|nahi ji|ji nahi|nahi hai|no|no sir|nope|nahi nahi|नहीं|नहीं जी|जी नहीं|नहीं है)$/u.test(all)
    if (yes || no) {
      const answer = { ...j.answer, [asked[0]!.id]: { value: yes ? 'Yes' : 'No', quote: text.trim().replace(/[.!।?]+$/, ''), by: 'shop' as const } }
      const rest = missing(j as Pick<Job, 'questions'>, { answer }), next = left(rest)
      const nod: Say[] = yes ? NOD : SHAME
      const word = known === 'en' ? (yes ? 'Great.' : 'I see.') : fresh(nod, (n) => said.some((s) => s.includes(n[0])), said.length)[0]
      return next ? { line: `${word} ${ask(next, known, said)}`, more: true, lang: known, outcome: 'answered', answer, intent: 'plain' } : { line: closing(known, !rest.length), more: false, lang: known, outcome: 'answered', answer, intent: 'plain' }
    }
  }

  const found: Intent[] = []
  for (const p of parts) {
    if (FILLER.test(p.trim())) continue
    const hit = INTENTS.find((i) => i.hear.test(p))
    if (!hit) return null
    // A number or a selling word means there may be an answer in here, unless the shop is only naming a time to call back.
    if (hit.then !== 'later' && hit.then !== 'end' && hit.then !== 'wrong' && (HOLDS_ANSWER.test(p) || (hit.id !== 'hold' && hit.id !== 'direct' && numbersIn(p).some((n) => n > 1)) || p.trim().split(' ').length > 14)) return null
    if (!found.includes(hit)) found.push(hit)
  }
  if (!found.length) return null
  found.sort((a, b) => INTENTS.indexOf(a) - INTENTS.indexOf(b))
  const top = found[0]!
  const lang: Lang = top.id === 'english' ? 'en' : top.id === 'hindi' ? 'hinglish' : known
  const reply = (r: Partial<Reply> & { line: string }): Reply => ({ more: true, lang, outcome: 'answered', answer: j.answer, intent: top.id, ...r })
  if (top.then === 'later') return reply({ line: closingLine(lang, 'call_later'), more: false, outcome: 'call_later' })
  if (top.then === 'wrong') return reply({ line: closingLine(lang, 'wrong_number'), more: false, outcome: 'wrong_number' })
  const v = { what: j.what, for: j.name || (lang === 'en' ? 'a customer' : 'ek customer') }
  const word = (i: Intent) => {
    const used = (t: string) => said.some((s) => s.includes(fill(t, v)))
    return fill(lang === 'en' ? fresh(i.en, used, said.length) : fresh(i.hi, (o) => used(o[0]), said.length)[0], v)
  }
  if (top.then === 'end') return reply({ line: word(top), more: false })
  // Two things in one breath get two short answers, never more.
  const body = (top.then === 'wait' ? [top] : found.filter((i) => i.then !== 'wait').slice(0, 2)).map(word).join(' ')
  if (top.then === 'wait' || !open.length) return reply({ line: open.length ? body : `${body} ${closingLine(lang)}`, more: open.length > 0 })
  // Move on from what they do not know, and stop when there is nothing else worth asking.
  const next = left(open)
  return next ? reply({ line: `${body} ${ask(next, lang, said)}` }) : reply({ line: `${body} ${closingLine(lang)}`, more: false })
}

const NOD: Say[] = [['Achha ji, badhiya.', 'अच्छा जी, बढ़िया।'], ['Theek hai ji.', 'ठीक है जी।'], ['Bahut achha.', 'बहुत अच्छा।']]
const SHAME: Say[] = [['Achha, theek hai ji.', 'अच्छा, ठीक है जी।'], ['Samajh gaya ji.', 'समझ गया जी।']]
const ALL_DONE: Say = ['Bas ji, itna hi poochna tha.', 'बस जी, इतना ही पूछना था।']
const closing = (lang: Lang, done: boolean) => `${done ? (lang === 'en' ? 'That is all I needed.' : ALL_DONE[0]) : ''} ${closingLine(lang)}`.trim()
export const goodbye = (lang: Lang) => closing(lang, true)
function ask(q: Question, lang: Lang, said: string[]) {
  if (lang === 'en') return fill(fresh(BACK_EN, (o) => said.some((s) => s.includes(o.split('{q}')[0]!)), said.length), { q: q.en })
  const used = (o: Say) => said.some((s) => s.includes(o[0].split('{q}')[0]!))
  return upper(fill(fresh(BACK, used, said.length)[0], { q: q.hi }))
}

// ---------- How each of these lines is spoken ----------
const split = (s: string) => s.split(/(?<=[.?!।])\s+/)
const plain: Say[] = [...INTENTS.flatMap((i) => i.hi), ...NOD, ...SHAME, ALL_DONE,
  ['Namaste, main Trunk Call app se ek AI assistant bol raha hoon, {for} ki taraf se.', 'नमस्ते, मैं Trunk Call app से एक AI assistant बोल रहा हूँ, {for} की तरफ़ से।'],
  ['Kya meri baat {what} se ho rahi hai?', 'क्या मेरी बात {what} से हो रही है?'],
  ['Namaste, main ek AI assistant hoon, {for} ki taraf se call kar raha hoon.', 'नमस्ते, मैं एक AI assistant हूँ, {for} की तरफ़ से call कर रहा हूँ।'],
  ['Kya main unka ek message de sakta hoon?', 'क्या मैं उनका एक message दे सकता हूँ?'],
  ['{what} ke baare mein poochna tha.', '{what} के बारे में पूछना था।'],
  ['Ye main customer se pooch kar bataunga.', 'ये मैं customer से पूछ कर बताऊँगा।'],
  ['Ye bhi customer se hi poochna padega ji.', 'ये भी customer से ही पूछना पड़ेगा जी।'],
  ['Abhi bas {what} ke baare mein poochna tha.', 'अभी बस {what} के बारे में पूछना था।'],
  ['Dhanyavaad, main unhe bata dunga.', 'धन्यवाद, मैं उन्हें बता दूँगा।'], ['Abhi kuch book nahi hua hai.', 'अभी कुछ book नहीं हुआ है।'],
  ['Theek hai, baad mein baat karte hain.', 'ठीक है, बाद में बात करते हैं।'], ['Dhanyavaad.', 'धन्यवाद।'], ['Maaf kijiye, galat number lag gaya.', 'माफ़ कीजिए, ग़लत number लग गया।']]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const SPOKEN = plain.flatMap(([t, v]) => { const vs = split(v); return split(t).map((s, i) => ({ test: new RegExp(`^${escape(s).replace(/\\\{(\w+)\\\}/g, '(?<$1>.{1,120}?)')}$`), voice: vs[i]! })) })
const QUESTION = new RegExp(`^(${[...BACK.map(([t]) => t.split('{q}')[0]!), 'Aur '].map(escape).join('|')})?(.+)\\?$`, 'i')
const LEAD = new Map([...BACK.map(([t, v]) => [t.split('{q}')[0]!.toLowerCase(), v.split('{q}')[0]!] as const), ['aur ', 'और ']])

/** A line in the script a Hindi voice reads best, when every sentence of it is one of ours. `asks` maps a question's words to theirs. Null when any part is unknown. */
export function voiced(text: string, asks: Map<string, string> = new Map()): string | null {
  const out = split(text).map((s) => {
    for (const { test, voice } of SPOKEN) {
      const m = s.match(test)
      // A Latin "ek customer" inside the line is ours too.
      if (m) return fill(voice, { ...m.groups, ...(m.groups?.for === 'ek customer' && { for: 'एक customer' }) })
    }
    const q = s.match(QUESTION)
    if (!q) return null
    const said = asks.get(q[2]!.toLowerCase()) ?? q[2]!.toLowerCase().split(' aur ').map((x) => asks.get(x)).reduce<string | null | undefined>((a, b) => (a === null || !b ? null : a ? `${a} और ${b}` : b), undefined)
    return said ? `${LEAD.get((q[1] ?? '').toLowerCase()) ?? ''}${said}?` : null
  })
  return out.every(Boolean) ? out.join(' ') : null
}
