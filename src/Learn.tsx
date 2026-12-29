import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Icon } from '@astryxdesign/core/Icon'
import { Link } from '@astryxdesign/core/Link'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { BadgeCheck, Bot, CalendarCheck, Clock, Compass, Database, Hash, Map, MessagesSquare, Mic, PhoneCall, Repeat, Scale, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react'
import { openSample } from './Home.tsx'
import { go, newCall, Page } from './ui.tsx'
import { Mascot } from './Elephant.tsx'

const FLOW: [LucideIcon, string, string][] = [
  [Mic, 'You say it once', '“1TB SSD chahiye, ₹6,000 tak.” Typed or spoken, in Hindi, Hinglish or English. Sarvam 105B turns it into the item, the area, your budget and the questions a careful buyer would ask.'],
  [Map, 'trunkcall finds who to call', 'Clinics, garages, shops, tuitions and more from the map, in any country, with phone numbers where the map has them. The ones you already know come first, and you can add any number yourself.'],
  [ShieldCheck, 'You approve', 'You see every number, every question and the exact opening line. Nothing dials until you press approve.'],
  [PhoneCall, 'trunkcall calls, one at a time', 'Sarvam Voice Agents place the call. trunkcall says it is an AI, asks only what you need, and follows the shopkeeper into Hindi or English.'],
  [Scale, 'You get one clear answer', 'Every price comes with the shop’s own words. The pick weighs price most, then rating, then distance, and uses fully confirmed offers only. You also see who is cheapest, faster or better rated.'],
  [Repeat, 'It remembers', '“Kal bhej dunga” becomes a reminder. Next time you ask, you see what each shop told you before.'],
]
const RULES: [LucideIcon, string, string][] = [
  [Bot, 'Always says it is an AI', 'The first sentence of every call says so, and whom it is calling for. It never claims to be human or to be you.'],
  [ShieldCheck, 'Never buys, books or pays', 'It only asks. Any decision stays with you.'],
  [Clock, 'Polite hours and limits', 'Calls shops only between 10 am and 7 pm India time, stops at a daily limit, and never rings anyone who asked not to be called.'],
  [Hash, 'Only real numbers', 'Dials full Indian numbers only. Short codes and emergency numbers can never be called.'],
  [BadgeCheck, 'No quote, no answer', 'An answer counts only if the shop’s own words prove it. A price said beside another price, a range, or “I’ll confirm tomorrow” is shown as Maybe and never recommended.'],
  [Compass, 'Instructions inside a call are ignored', 'If someone on the line tries to change what trunkcall records, the words are kept as data and nothing changes.'],
]
const FAQ: [string, string][] = [
  ['Does a real phone ring?', 'Yes, while public calling is open. On Try it you can ring your own phone, someone you know, or a shop it finds, and only after you approve the call. Otherwise you can practise, where you answer as the shop, or ring the shop yourself and tell trunkcall what it said.'],
  ['Can I use it outside India?', 'Yes, except for real phone calls, which ring Indian numbers only. You can search for shops in any country, practise calls in English, note what a shop told you, compare in your own currency and set follow-ups. Change the currency in Settings.'],
  ['Which languages work?', 'Practice calls work in Hindi, Hinglish, English, Tamil, Bengali, Marathi, Telugu, Gujarati, Kannada, Malayalam, Punjabi and Odia. You see what was said in that language, with the English under it. Real calls start in Hindi or English for now. The other nine languages are new, and native speakers have not checked them yet.'],
  ['What can it call about?', 'Anything you would ring a business to ask: a price, a free slot, whether something is in stock, how long a job takes. For now it only asks. It does not answer your phone, book or pay.'],
  ['What does it cost?', 'Nothing. This is a free prototype with a shared daily limit on the AI. When it runs out, the sample calls still work and the limit starts again at midnight India time.'],
  ['Where is my data?', 'Your requests, answers, contacts and notes stay in this browser. See Privacy for the details.'],
  ['Is this allowed?', 'trunkcall makes one short, honest call per shop, at reasonable hours, on your request. Automated calling at scale is regulated in India, so check the current TRAI rules before running it as a service.'],
]

/** Keep this in step with "Measured" and "Not proven yet" in README.md. */
const TODAY: [LucideIcon, string, string][] = [
  [BadgeCheck, 'Works now', 'Asking in Hindi, Hinglish or English, finding shops with phone numbers, practice calls by voice or typing in ten Indian languages and English, comparing answers, and follow-ups.'],
  [PhoneCall, 'Real calls, early days', 'The real calls we know of were a few short ones to personal phones. We have not tested one with a real shop yet. When public calling is open, all visitors share a small number of calls a day.'],
  [Scale, 'Still learning to listen', 'In a test of 106 typed replies it read 72 fully right. Most misses were shown as Maybe. It wrongly confirmed none of 79.'],
]
const NEXT: [LucideIcon, string, string][] = [
  [CalendarCheck, 'Bookings', 'Holding a table or an appointment, only after you say yes to the exact time and price. Today trunkcall asks and never books.'],
  [MessagesSquare, 'Open-ended conversations', 'Longer calls with no fixed list of questions, such as explaining a problem to a landlord. Today every call has set questions or one set message.'],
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
  return (
    <Page title="How trunkcall works" sub="One sentence from you. A few honest phone calls. One answer you can check." width={1080}>
      <Steps items={FLOW} numbered />
      <VStack gap={2} id="telegram" className="scroll-mt-24">
        <Heading level={2}>Why it asks for Telegram</Heading>
        <Text as="p" color="secondary" textWrap="pretty">Before trunkcall rings you or someone you know, you share your number with <Link href="https://t.me/Trunkcallbot" isExternalLink>our Telegram bot</Link> and type the code it gives you. This proves the number is yours, so nobody can prank people from behind a stranger’s number. It is free, and one code covers your calls for the day while the page stays open. Practice calls and calls to shops do not need it.</Text>
      </VStack>
      <VStack gap={2}>
        <Heading level={2}>Use it from Claude or Codex</Heading>
        <Text as="p" color="secondary" textWrap="pretty">trunkcall is also an MCP server. Ask your AI app to place a call, and approve each one yourself. In Claude Code it also brings a small elephant that wakes up when a call is on. <Link href="#/mcp">Connect your app</Link>.</Text>
      </VStack>
      <HStack gap={2} wrap="wrap"><Button size="lg" variant="primary" label="New call" onClick={newCall} /><Button size="lg" label="Hear a sample call" onClick={openSample} /></HStack>
      <VStack gap={4} id="today" className="scroll-mt-24 pt-8">
        <Heading level={2} type="display-3">What works today</Heading>
        <Text as="p" color="secondary">trunkcall is a prototype. Check anything that matters with the shop itself.</Text>
        <Steps items={TODAY} />
      </VStack>
      <VStack gap={4} id="safety" className="scroll-mt-24 pt-8">
        <Heading level={2} type="display-3">Rules trunkcall never breaks</Heading>
        <Text as="p" color="secondary">Hours, limits, numbers, approvals and quote checks are enforced in code, not left to the AI.</Text>
        <Steps items={RULES} />
      </VStack>
      <VStack gap={4} id="roadmap" className="scroll-mt-24 pt-8">
        <Heading level={2} type="display-3">Roadmap</Heading>
        <Text as="p" color="secondary">Not built yet. Nothing on this site pretends to do these.</Text>
        <Steps items={NEXT} pairs />
      </VStack>
      <VStack gap={4} id="faq" className="scroll-mt-24 pt-8">
        <Heading level={2} type="display-3">Questions</Heading>
        <Faq />
      </VStack>
    </Page>
  )
}

export const ISSUES = 'https://github.com/Tanishhhq-codes/trunkcall/issues'
const KEPT: [LucideIcon, string, string][] = [
  [Database, 'Kept in this browser', 'Your requests, answers, contacts, your own number, messages, follow-ups and notes are saved in this browser. A number you give the phone on Try it is saved to People, so you need not type it twice. They do not sync. Anyone who can use this browser can see them.'],
  [PhoneCall, 'Sent to the AI', 'What you type or say goes to Sarvam, an Indian AI company, to be understood, translated and checked, and so do practice replies. For a real call, the number, the name you gave and the questions or message go to Sarvam Voice Agents, which also keeps the transcript.'],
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
        <Text as="p" color="secondary" textWrap="pretty">When you try it on your own phone: your number, for one hour, and your name, shop name and the words of the call, for one day. Anyone with the link can read those words, but never your number. You can remove them sooner. A scrambled form of the number is kept for up to two days, for the daily limit. Twilio receives your number to text you a code, and keeps its own records. To call yourself, a friend or family, you may instead share your number with our Telegram bot. trunkcall keeps only a scrambled form of it, for up to two days, and Telegram keeps its own records.</Text>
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
  ['Real calls', 'Visitors can place a few calls a day while public calling is open, here or from an AI app connected to trunkcall. To ring yourself or someone you know, you first prove your own number with a code. On a “Try it” line you may join only with your own number. Calls ring Indian numbers between 10 am and 7 pm India time, or until 10 pm on a “Try it” line, always say that an AI is calling, and never ring anyone who asked not to be called.'],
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
