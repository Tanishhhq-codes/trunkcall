import { Heading } from '@astryxdesign/core/Heading'
import { Icon } from '@astryxdesign/core/Icon'
import { Link } from '@astryxdesign/core/Link'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { GitBranch, Heart, Phone } from 'lucide-react'
import { Cord } from './Cord.tsx'

const COLUMNS: [string, [string, string][]][] = [
  ['Use trunkcall', [['New call', '#/home'], ['Requests', '#/requests'], ['Follow-ups', '#/followups'], ['Memory', '#/memory'], ['Settings', '#/settings']]],
  ['Learn', [['How it works', '#/how'], ['Safety rules', '#/how#safety'], ['Questions', '#/how#faq'], ['Privacy', '#/privacy']]],
  ['Built on', [['Sarvam 105B', 'https://docs.sarvam.ai'], ['Sarvam Voice Agents', 'https://docs.sarvam.ai/voice-agents/why-voice-agents'], ['Saaras speech to text', 'https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview'], ['Bulbul voices', 'https://docs.sarvam.ai'], ['Google Maps places', 'https://mapsplatform.google.com']]],
]
const PROMISES = ['Says it is an AI', 'Never buys or pays', '9 am to 8 pm only', 'Every answer has a quote']

/** The same footer on every page: where to go next, what trunkcall promises, and who built it. */
export function SiteFooter() {
  return (
    <footer className="rova-footer relative mt-6 overflow-hidden border-t border-[var(--color-border)]">
      <Cord sag={0.35} className="pointer-events-auto h-24 opacity-80" />
      <VStack gap={10} className="mx-auto w-full max-w-6xl px-6 pb-6">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <VStack gap={4} className="col-span-2 md:col-span-1">
            <HStack gap={2} vAlign="center"><Icon icon={Phone} color="accent" /><Heading level={2}>trunkcall</Heading></HStack>
            <Text as="p" color="secondary" textWrap="pretty">Say what you need once. trunkcall phones the local shops in your language, and comes back with prices you can trust.</Text>
            <HStack gap={2} wrap="wrap">
              {PROMISES.map((p) => <Text key={p} type="supporting" className="rounded-full border border-[var(--color-border)] px-3 py-1">{p}</Text>)}
            </HStack>
          </VStack>
          {COLUMNS.map(([title, links], i) => (
            <VStack key={title} gap={3} className={i === 2 ? 'col-span-2 md:col-span-1' : ''}>
              <Text type="label" color="secondary">{title}</Text>
              {links.map(([label, href]) => <Link key={label} href={href} isExternalLink={href.startsWith('http')}>{label}</Link>)}
            </VStack>
          ))}
        </div>
        <p aria-hidden className="rova-wordmark select-none">trunkcall</p>
        <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap" className="border-t border-[var(--color-border)] pt-5">
          <HStack gap={1.5} vAlign="center"><Icon icon={Heart} size="xsm" color="accent" /><Text type="supporting" color="secondary">Made in Meerut by TJ for the Sarvam Year-End Hackathon 2026.</Text></HStack>
          <HStack gap={4} vAlign="center" wrap="wrap">
            <Link href="https://github.com/Tanishhhq-codes" isExternalLink><HStack gap={1} vAlign="center"><Icon icon={GitBranch} size="sm" />GitHub</HStack></Link>
            <Text type="supporting" color="secondary">Shop data © Google, OpenStreetMap contributors</Text>
          </HStack>
        </HStack>
      </VStack>
    </footer>
  )
}
