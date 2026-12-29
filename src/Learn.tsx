import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Icon } from '@astryxdesign/core/Icon'
import { Link } from '@astryxdesign/core/Link'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { Database, Map, PhoneCall, Trash2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { openSample } from './Home.tsx'
import { useHealth } from './health.ts'
import { go, newCall, Page } from './ui.tsx'
import { Mascot } from './Elephant.tsx'

const FLOW: [string, string][] = [
  ['You say it once', 'Typed or spoken, in Hindi, Hinglish or English. It works out who to ring and what to ask.'],
  ['You approve', 'You see the shop, the number, the questions and the opening line. Nothing rings before your yes.'],
  ['It calls', 'It says it is an AI, asks only what you need, and follows the shopkeeper into Hindi or English.'],
  ['You can check the answer', 'Every price comes with the shop’s own words. “Kal bhej dunga” becomes a reminder.'],
]
const rules = (until: number): [string, ReactNode][] => [
  ['It says it is an AI.', 'In the first sentence of every call, along with whom it is calling for.'],
  ['It never buys, books or pays.', 'It asks questions and passes on messages. The decision stays with you.'],
  ['No proof, no answer.', 'An answer counts only if the shop’s own words prove it. A range, or “I’ll confirm tomorrow”, is shown as Maybe and never recommended.'],
  ['No calls at night.', `Full Indian numbers only, from 10 am to ${until} pm there, up to a daily limit. Anyone who asks not to be called is never rung again.`],
]
const FAQ: [string, string][] = [
  ['Does a real phone ring?', 'Yes, while public calling is open, and only after you approve the call. On Try it you can ring your own phone, someone you know, or a shop it finds. You can also practise in the browser, where no phone rings.'],
  ['Can I use it outside India?', 'Partly. Real calls ring Indian numbers only. You can still search for shops in any country, practise in English and compare prices in your own currency.'],
  ['Which languages work?', 'Real calls start in Hindi or English. Practice calls also work in Tamil, Bengali, Marathi, Telugu, Gujarati, Kannada, Malayalam, Punjabi and Odia. Native speakers have not checked those nine yet.'],
  ['What does it cost?', 'Nothing. It is a free prototype, and everyone shares a daily limit on calls and AI. The sample calls always work.'],
  ['Where is my data?', 'On this site, your requests, answers and contacts stay in your browser. If you place a real call or connect an AI app, the server keeps some details for a while, such as your name and number for up to 30 days for an AI app. Privacy has the full list.'],
  ['Is this allowed?', 'trunkcall makes one short, honest call at a time, in the day, because you asked for it. Automated calling at scale is regulated in India, so check the current TRAI rules before running it as a service.'],
]

/** Keep this in step with "Measured" and "Not proven yet" in README.md. */
const TODAY: [string, string][] = [
  ['Works now', 'Finding shops, practice calls by voice or typing, comparing answers, follow-ups, and calling from Claude, Codex or Cursor.'],
  ['Early days', 'We have rung personal phones and some local businesses. Some businesses were confused by an AI calling, and some got angry. We have not measured how often a shop gives a usable answer.'],
  ['Still learning', 'In a test of 106 typed replies it read 72 fully right. Most misses were shown as Maybe. It wrongly confirmed none of 79.'],
  ['Not built yet', 'Bookings, and open-ended calls to other people. Practice calls to your own phone from an AI app are open-ended already.'],
]

export const Steps = ({ items, numbered, pairs }: { items: [LucideIcon, string, string][]; numbered?: boolean; pairs?: boolean }) => (
  <div className={`grid gap-4 sm:grid-cols-2 ${pairs ? '' : 'lg:grid-cols-3'}`}>
    {items.map(([icon, title, body], i) => (
      <VStack key={title} gap={3} className="rounded-3xl border border-[var(--color-border)] p-6">
        <HStack gap={3} vAlign="center"><Icon icon={icon} color="accent" />{numbered && <Text color="secondary" hasTabularNumbers>0{i + 1}</Text>}</HStack>
        <Heading level={3}>{title}</Heading>
        <Text as="p" color="secondary" textWrap="pretty">{body}</Text>
      </VStack>
    ))}
  </div>
)

const Faq = () => <CollapsibleGroup>{FAQ.map(([q, a]) => <Collapsible key={q} value={q} defaultIsOpen={false} trigger={<Text weight="semibold" type="large">{q}</Text>}><Text as="p" color="secondary" textWrap="pretty" className="pb-3">{a}</Text></Collapsible>)}</CollapsibleGroup>

export function HowItWorks() {
  const until = (useHealth()?.until ?? 19) - 12
  return (
    <Page title="How trunkcall works" sub="One sentence from you. A few honest phone calls. One answer you can check." width={1216}>
      <div className="tc-mcp-once is-four"><ol>{FLOW.map(([title, body]) => <li key={title}><h2>{title}</h2><p>{body}</p></li>)}</ol></div>
      <HStack gap={2} wrap="wrap"><Button size="lg" variant="primary" label="New call" onClick={newCall} /><Button size="lg" label="Hear a sample call" onClick={openSample} /></HStack>
      <section id="safety" aria-labelledby="safety-t" className="tc-how">
        <h2 id="safety-t" className="tc-h2">Rules it never breaks.</h2>
        <ul>
          {rules(until).map(([rule, why]) => <li key={rule}><h3>{rule}</h3><p>{why}</p></li>)}
          <li id="telegram"><h3>No anonymous calls.</h3><p>Before it rings anyone for you, you prove your own number with a free code from <Link href="https://t.me/Trunkcallbot" isExternalLink>our Telegram bot</Link>. On this site one code lasts the day. An AI app needs one about once a month.</p></li>
        </ul>
      </section>
      <section id="today" aria-labelledby="today-t" className="tc-how">
        <h2 id="today-t" className="tc-h2">Where it stands today.</h2>
        <dl>{TODAY.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl>
        <p>You can also use it <Link href="#/mcp">from Claude, Codex or Cursor</Link>. In Claude Code it brings a small elephant that wakes up when a call is on.</p>
      </section>
      <section id="faq" aria-labelledby="faq-t" className="tc-how">
        <h2 id="faq-t" className="tc-h2">Questions.</h2>
        <Faq />
      </section>
    </Page>
  )
}

export const ISSUES = 'https://github.com/Tanishhhq-codes/trunkcall/issues'
const KEPT: [LucideIcon, string, string][] = [
  [Database, 'Kept in this browser', 'Your requests, answers, contacts, your own number, messages, follow-ups and notes are saved in this browser. A number you give the phone on Try it is saved to People, so you need not type it twice. They do not sync. Anyone who can use this browser can see them.'],
  [PhoneCall, 'Sent to the AI', 'What you type or say, with the last few messages around it, goes to Sarvam, an Indian AI company, to be understood, translated and checked, and so do practice replies. For a real call, the number, the name you gave and the questions or message go to Sarvam Voice Agents, which also keeps the transcript.'],
  [Map, 'Sent to find shops', 'The kind of shop and the area (or your location, if you allow it) go to the map service to find shops.'],
  [Trash2, 'Yours to delete', 'In Memory you can download everything or forget it all at once. Turn off “Keep transcripts” in Settings to keep only the answers.'],
]
export function Privacy() {
  return (
    <Page title="Privacy" sub="What trunkcall keeps, what it sends, and how to delete it." width={880}>
      <Steps items={KEPT} pairs />
      <VStack gap={3}>
        <Heading level={2}>What the server keeps</Heading>
        <Text as="p" color="secondary" textWrap="pretty">For everyone: a scrambled form of your internet address, for up to two days, so that limits are fair. The server has no accounts or adverts. Vercel counts visits to this site, without cookies, and is never sent the link to a call.</Text>
        <Text as="p" color="secondary" textWrap="pretty">For a real call: your approval, with the number and the words, for one hour. Then the questions or message and a scrambled form of the number, for 30 days, so the result can be read. When you place a call from the phone on Try it, the words of the call are also kept for one day. If someone asks not to be called, the scrambled number is kept so that they are never rung again.</Text>
        <Text as="p" color="secondary" textWrap="pretty">When you try it on your own phone: your number, for one hour, and your name, shop name and the words of the call, for one day. Anyone with the link can read those words, but never your number. You can remove them sooner. A scrambled form of the number is kept for up to two days, for the daily limit. Twilio receives your number to text you a code, and keeps its own records. Before any call you place, you may instead share your number with our Telegram bot. trunkcall keeps only a scrambled form of it, for up to two days, and Telegram keeps its own records.</Text>
        <Text as="p" color="secondary" textWrap="pretty">When you connect Claude, Codex or another AI app: your name and number, for up to 30 days after you last used it, so that trunkcall can ring you. The shops it found and the name of whoever you called are kept for one day, and the rest is kept as for any real call. Your AI app also sees what you ask and what was said, and keeps its own records.</Text>
        <Text as="p" color="secondary" textWrap="pretty">Contacts and messages to people are never sent to be stored on this public site. The host, Vercel, keeps its own short-lived technical logs.</Text>
        <Text as="p" color="secondary" textWrap="pretty">Questions, or something of yours to remove? <Link href={ISSUES} isExternalLink>Open an issue on GitHub</Link>. Issues are public, so leave out personal details.</Text>
      </VStack>
    </Page>
  )
}

const TERMS: [string, string][] = [
  ['A free prototype', 'trunkcall is a hackathon prototype by TJ, offered free so that people can try it. It may change, pause or stop at any time, and it comes with no guarantee.'],
  ['Check before you act', 'The AI can mishear or misread. Look at the exact words under each answer, and check a price or a time with the shop before you spend money or travel. Do not use trunkcall for emergencies, or for medical, legal or financial decisions.'],
  ['Use it honestly', 'Ask real questions of real businesses, and send messages only to people who would expect to hear from you. No selling, threats, pranks, harassment or pretending to be someone else.'],
  ['Real calls', 'Visitors can place a few calls a day while public calling is open, here or from an AI app connected to trunkcall. Before your first call of the day, you prove your own number with a code. On a “Try it” line you may join only with your own number. Calls ring Indian numbers between 10 am and 7 pm India time, or until 10 pm on a “Try it” line, always say that an AI is calling, and never ring anyone who asked not to be called.'],
  ['What you type', 'Do not enter passwords, card numbers, one-time codes or other people’s private details. What you type stays yours.'],
  ['Limits', 'Each visitor shares a daily allowance. Trying to get around it, or overloading the site, may get an address blocked.'],
]
export function Terms() {
  return (
    <Page title="Terms of use" sub="Short and in plain words. By using trunkcall you agree to them." width={768}>
      <VStack gap={6}>
        {TERMS.map(([title, body]) => <VStack key={title} gap={1}><Heading level={2}>{title}</Heading><Text as="p" color="secondary" textWrap="pretty">{body}</Text></VStack>)}
        <Text as="p" type="supporting" color="secondary">Last changed on 29 December 2026.</Text>
      </VStack>
    </Page>
  )
}

export function NotFound() {
  return (
    <Page title="This line is dead" sub="That page does not exist. It may have moved, or the link was cut short." width={880}>
      <Mascot asleep className="max-w-80" />
      <HStack gap={2} wrap="wrap"><Button size="lg" variant="primary" label="New call" onClick={newCall} /><Button size="lg" label="Your calls" onClick={() => go('requests')} /></HStack>
    </Page>
  )
}
