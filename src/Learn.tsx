import { Collapsible, CollapsibleGroup } from '@astryxdesign/core/Collapsible'
import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { Icon } from '@astryxdesign/core/Icon'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { BadgeCheck, Bot, Clock, Compass, Database, Hash, Map, Mic, PhoneCall, Repeat, Scale, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react'
import { openSample } from './Home.tsx'
import { go, Page } from './ui.tsx'
import { Mascot } from './Elephant.tsx'

const FLOW: [LucideIcon, string, string][] = [
  [Mic, 'You say it once', '“1TB SSD chahiye, ₹6,000 tak.” Typed or spoken, in Hindi, Hinglish or English. Sarvam 105B turns it into the item, the area, your budget and the questions a careful buyer would ask.'],
  [Map, 'trunkcall finds who to call', 'Clinics, garages, shops, tuitions and more from Google Maps, with ratings and numbers. The ones you already know come first, and you can add any number yourself.'],
  [ShieldCheck, 'You approve', 'You see every number, every question and the exact opening line. Nothing dials until you press approve.'],
  [PhoneCall, 'trunkcall calls, one at a time', 'Sarvam Voice Agents place the call. trunkcall says it is an AI, asks only what you need, and follows the shopkeeper into Hindi or English.'],
  [Scale, 'You get one clear answer', 'Every price comes with the shop’s own words. The cheapest fully confirmed offer is picked, and you see who is faster or better rated.'],
  [Repeat, 'It remembers', '“Kal bhej dunga” becomes a reminder. Next time you ask, you see what each shop told you before.'],
]
const RULES: [LucideIcon, string, string][] = [
  [Bot, 'Always says it is an AI', 'The first sentence of every call says so, and whom it is calling for. It never claims to be human or to be you.'],
  [ShieldCheck, 'Never buys, books or pays', 'It only asks. Any decision stays with you.'],
  [Clock, 'Polite hours and limits', 'Calls only between 9 am and 8 pm India time, stops at a daily limit, and never repeats a call on its own.'],
  [Hash, 'Only real numbers', 'Dials full Indian numbers only. Short codes and emergency numbers can never be called.'],
  [BadgeCheck, 'No quote, no answer', 'An answer counts only if the shop’s own words prove it. A price said beside another price, a range, or “I’ll confirm tomorrow” is shown as Maybe and never recommended.'],
  [Compass, 'Instructions inside a call are ignored', 'If someone on the line tries to change what trunkcall records, the words are kept as data and nothing changes.'],
]
const FAQ: [string, string][] = [
  ['Does a real phone ring?', 'Only when the server owner has set up Sarvam Voice Agents and you approve the calls. Otherwise you can practise, where you answer as the shop, or ring the shop yourself and tell trunkcall what it said.'],
  ['Which languages work?', 'Hindi, Hinglish and English, in speech and text. Answers in Devanagari or Latin letters are both read, including prices in words like “saadhe paanch hazaar”. Next on the list are Tamil, Telugu, Bengali, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia and Assamese, which Sarvam’s calling voices already speak.'],
  ['What can it call about?', 'Anything you would ring a business to ask: a price, a free slot, whether something is in stock, how long a job takes. For now it only asks. It does not answer your phone, book or pay.'],
  ['What does it cost?', 'Understanding a request costs a fraction of a rupee. Real calls cost about ₹4 a minute through Sarvam. There is a daily spending cap on the server.'],
  ['Where is my data?', 'Your requests, answers and notes stay in this browser. See Privacy for the details.'],
  ['Is this allowed?', 'trunkcall makes one short, honest call per shop, at reasonable hours, on your request. Automated calling at scale is regulated in India, so check the current TRAI rules before running it as a service.'],
]

const Steps = ({ items, numbered }: { items: [LucideIcon, string, string][]; numbered?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      <HStack gap={2} wrap="wrap"><Button size="lg" variant="primary" label="Make a request" onClick={() => go('home')} /><Button size="lg" label="Hear a sample call" onClick={openSample} /></HStack>
      <VStack gap={4} id="safety" className="scroll-mt-24 pt-8">
        <Heading level={2} type="display-3">Rules trunkcall never breaks</Heading>
        <Text as="p" color="secondary">Hours, limits, numbers, approvals and quote checks are enforced in code, not left to the AI.</Text>
        <Steps items={RULES} />
      </VStack>
      <VStack gap={4} id="faq" className="scroll-mt-24 pt-8">
        <Heading level={2} type="display-3">Questions</Heading>
        <Faq />
      </VStack>
    </Page>
  )
}

const KEPT: [LucideIcon, string, string][] = [
  [Database, 'Kept in this browser', 'Your requests, the shops’ answers, follow-ups and notes are saved in this browser only. They do not sync and nobody else can see them.'],
  [PhoneCall, 'Sent to make a call', 'What you typed or said goes to Sarvam to be understood. For a real call, the shop’s number, your first name and the questions go to Sarvam Voice Agents. The call’s transcript comes back to be read.'],
  [Map, 'Sent to find shops', 'The kind of shop and the area (or your location, if you allow it) go to the map service to find shops.'],
  [Trash2, 'Yours to delete', 'Turn off “Keep transcripts” in Settings to keep only the answers. In Memory you can download everything or forget it all at once.'],
]
export function Privacy() {
  return (
    <Page title="Privacy" sub="What trunkcall keeps, what it sends, and how to delete it." width={880}>
      <Steps items={KEPT} />
      <Text as="p" type="supporting" color="secondary">The server running trunkcall does not store your conversations in production. It keeps only a count of today’s spending and calls, so the daily limits work.</Text>
    </Page>
  )
}

export function NotFound() {
  return (
    <Page title="This line is dead" sub="That page does not exist. It may have moved, or the link was cut short." width={880}>
      <Mascot asleep className="max-w-80" />
      <HStack gap={2} wrap="wrap"><Button size="lg" variant="primary" label="Back to a new call" onClick={() => go('home')} /><Button size="lg" label="See your requests" onClick={() => go('requests')} /></HStack>
    </Page>
  )
}
