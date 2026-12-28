import { Button } from '@astryxdesign/core/Button'
import { CodeBlock } from '@astryxdesign/core/CodeBlock'
import { Heading } from '@astryxdesign/core/Heading'
import { Link } from '@astryxdesign/core/Link'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { BadgeCheck, KeyRound, MapPin, PhoneCall, ShieldCheck, Smartphone, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ISSUES, Steps } from './Learn.tsx'
import { Ascii } from './scenes/Ascii.tsx'
import { go, Page } from './ui.tsx'

const address = `${location.origin}/mcp`
const APPS = {
  claude: { label: 'Claude', how: 'In Claude, open Settings, then Connectors, and add a custom connector with this address. Then press Connect.', code: address },
  code: { label: 'Claude Code', how: 'Run this in your terminal. Then type /mcp inside Claude Code to sign in.', code: `claude mcp add --transport http trunkcall ${address}` },
  codex: { label: 'Codex', how: 'Run these two lines in your terminal. The second one signs you in.', code: `codex mcp add trunkcall --url ${address}\ncodex mcp login trunkcall` },
}
type App = keyof typeof APPS

const TALK = [
  ['You', 'Ask a cycle shop near Andheri what a full service costs.'],
  ['trunkcall', 'Ring this shop? You see its number, the opening line and the question.'],
  ['You', 'Call now'],
  ['trunkcall', '₹450. PAKKA. “Full service saade chaar sau.”'],
] as const

const NEXT: [LucideIcon, string, string][] = [
  [KeyRound, 'Enter your invite code', 'A trunkcall page opens. Give the code, your name and your Indian mobile number.'],
  [Smartphone, 'Prove the number is yours', 'Share it with our Telegram bot and type the code it gives you. Each app needs this about once a month.'],
  [PhoneCall, 'Ring yourself first', 'Go back to your app and say: “Use trunkcall to call my phone.”'],
]
const RULES: [LucideIcon, string, string][] = [
  [ShieldCheck, 'You approve every call', 'trunkcall asks you to approve the number and the words, in the app or on a page it links to. If you set your app to approve by itself, that yes is no longer yours.'],
  [MapPin, 'Indian numbers only', 'You get a few calls a day, during calling hours in India. Every call says that an AI is calling.'],
  [BadgeCheck, 'Answers you can check', 'PAKKA means the words on the call prove it. MAYBE means check it yourself. It only asks: it never books or pays.'],
]

/** Whether AI apps can sign in now. The server answers this address only while the site admin has it switched on. */
function useOn() {
  const [on, setOn] = useState<boolean>()
  useEffect(() => void fetch('/.well-known/oauth-protected-resource').then((r) => r.json()).then((x) => setOn(!!x.resource), () => setOn(false)), [])
  return on
}

export function Connect() {
  const [app, setApp] = useState<App>('claude')
  const on = useOn()
  const { how, code } = APPS[app]
  return (
    <Page title="Use it in Claude" sub="Ask Claude or Codex to phone a shop. You approve the number and the words. It brings back the answer." width={1080}>
      {on === false && (
        <VStack gap={1} role="status">
          <Heading level={2} type="display-3" color="accent">Coming soon</Heading>
          <Text as="p">You cannot connect yet. This is how it will work.</Text>
        </VStack>
      )}
      <VStack as="figure" gap={5} className="tc-terminal" aria-label="An example of trunkcall in an AI app">
        <Ascii shape="elephant" level={() => 0} className="tc-terminal-art" />
        <VStack gap={3}>
          <Text type="code" color="secondary">Example</Text>
          {TALK.map(([who, words]) => (
            <VStack key={words} gap={0}>
              <Text type="code" color={who === 'You' ? 'secondary' : 'accent'}>{who}</Text>
              <Text type="code">{words}</Text>
            </VStack>
          ))}
        </VStack>
      </VStack>

      <VStack gap={4}>
        <Heading level={2} type="display-3">Add trunkcall to your app</Heading>
        <SegmentedControl label="Your AI app" value={app} onChange={(v) => setApp(v as App)}>
          {Object.entries(APPS).map(([id, a]) => <SegmentedControlItem key={id} value={id} label={a.label} />)}
        </SegmentedControl>
        <Text as="p" textWrap="pretty">{how}</Text>
        <CodeBlock code={code} hasLanguageLabel={false} isWrapped width="100%" />
      </VStack>

      <VStack gap={4}>
        <Heading level={2} type="display-3">Then sign in once</Heading>
        <Steps items={NEXT} numbered />
      </VStack>

      <VStack gap={2} id="invite" className="scroll-mt-24">
        <Heading level={2} type="display-3">You need an invite code</Heading>
        <Text as="p" color="secondary" textWrap="pretty">This is a small test, and codes come from the site admin. To ask for one, <Link href={ISSUES} isExternalLink>open an issue on GitHub</Link>. Issues are public, so leave out your phone number and never post a code. Without a code you can still use Try it.</Text>
        <HStack gap={2} wrap="wrap" className="pt-2"><Button size="lg" label="Go to Try it" onClick={() => go('try')} /></HStack>
      </VStack>

      <VStack gap={4}>
        <Heading level={2} type="display-3">Good to know</Heading>
        <Steps items={RULES} />
        <Text as="p" color="secondary">trunkcall keeps your name and number for up to 30 days after you last use it. <Link href="#/privacy">Read what it keeps</Link>.</Text>
      </VStack>
    </Page>
  )
}
