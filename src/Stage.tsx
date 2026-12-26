import { Button } from '@astryxdesign/core/Button'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { useEffect, useState } from 'react'
import type { Job, Shop } from '../shared/core.ts'
import { stopQueue } from './caller.ts'
import { Cord } from './Cord.tsx'
import { useSpoken } from './voice.ts'

const clock = (from?: string) => {
  const s = from ? Math.max(0, Math.round((Date.now() - Date.parse(from)) / 1000)) : 0
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export function Timer({ from }: { from?: string }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return <Text hasTabularNumbers color="secondary">{clock(from)}</Text>
}

/** The line being spoken, filling in as the voice reaches each word. */
export function Caption({ text, big }: { text: string; big?: boolean }) {
  const now = useSpoken()
  const at = now.text === text ? now.at : text.length
  return (
    <Heading level={2} type={big ? 'display-2' : 'display-3'} justify={big ? 'center' : 'start'} textWrap="balance" wordBreak="break-word">
      {text.slice(0, at)}<Text type="inherit" color="disabled">{text.slice(at)}</Text>
    </Heading>
  )
}

/** The call, filling the screen. */
export function Stage({ job, shop, queued }: { job: Job; shop: Shop; queued: Shop[] }) {
  const line = shop.lines.at(-1)
  return (
    <VStack className="min-h-full" vAlign="between" gap={6}>
      <HStack hAlign="center" vAlign="center" gap={3} wrap="wrap" className="px-6 pt-8">
        <StatusDot variant="accent" label="On the call" isPulsing />
        <Text weight="semibold">{shop.name}</Text>
        <Timer from={shop.at} />
        {job.sample && <Text color="secondary">Made-up call</Text>}
      </HStack>
      <Cord sag={0.12} energy={!line || (!job.sample && shop.mode === 'live') ? 0.3 : 0} className="h-40 lg:h-56" />
      <VStack gap={3} hAlign="center" className="mx-auto min-h-64 w-full max-w-5xl px-6" role="log" aria-live="polite">
        {line ? (
          <>
            <Text type="large" color={line.who === 'rova' ? 'accent' : 'secondary'}>{line.who === 'rova' ? 'trunkcall' : shop.name}</Text>
            <Caption key={shop.lines.length} text={line.text} big />
          </>
        ) : (
          <>
            <Heading level={2} type="display-2" justify="center">{job.sample ? 'Ringing…' : 'Talking to the shop'}</Heading>
            {!job.sample && <Text as="p" color="secondary" justify="center">The answers appear here about a minute after the call ends.</Text>}
          </>
        )}
      </VStack>
      <HStack hAlign="center" vAlign="center" gap={4} wrap="wrap" className="px-6 pb-8">
        {queued.length > 0 ? <><Text color="secondary">{`Next: ${queued.map((s) => s.name).join(', ')}`}</Text><Button size="sm" label="Stop after this call" onClick={() => stopQueue(job.id)} /></> : <Text color="secondary">Last call</Text>}
      </HStack>
    </VStack>
  )
}
