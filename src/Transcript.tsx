import { VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import type { Line } from '../shared/core.ts'

export const Transcript = ({ lines, shop }: { lines: Line[]; shop: string }) => (
  <VStack gap={4} role="log" aria-live="polite">
    {lines.map((l, i) => (
      <VStack key={i} gap={0.5}>
        <Text type="supporting">{l.who === 'rova' ? 'trunkcall' : shop}</Text>
        <Text as="p" type="large" color={l.who === 'rova' ? 'secondary' : 'primary'} wordBreak="break-word">{l.own ?? l.text}</Text>
        {l.own && <Text as="p" type="supporting" color="secondary" wordBreak="break-word">{l.text}</Text>}
      </VStack>
    ))}
  </VStack>
)
