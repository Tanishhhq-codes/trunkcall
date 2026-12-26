import { Link } from '@astryxdesign/core/Link'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { Logo } from './Logo.tsx'

const LINKS = [['How it works', '#/how'], ['What works today', '#/how#today'], ['Safety rules', '#/how#safety'], ['Questions', '#/how#faq'], ['Roadmap', '#/how#roadmap'], ['Privacy', '#/privacy'], ['Terms', '#/terms'], ['GitHub', 'https://github.com/Tanishhhq-codes/trunkcall']] as const

/** The same footer on every page. */
export function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-[var(--color-border)]">
      <VStack gap={8} className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
        <Logo className="tc-wordmark" />
        <HStack gap={5} hAlign="center" wrap="wrap">
          {LINKS.map(([label, href]) => <Link key={label} href={href} isExternalLink={href.startsWith('http')}>{label}</Link>)}
        </HStack>
        <VStack gap={1} hAlign="center">
          <Text type="supporting" color="secondary" justify="center">A prototype, made in India by TJ for the Sarvam Year-End Hackathon 2026.</Text>
          <Text type="supporting" color="secondary" justify="center">Shop data © Google, OpenStreetMap contributors</Text>
        </VStack>
      </VStack>
    </footer>
  )
}
