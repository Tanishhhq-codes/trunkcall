import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { useLayoutEffect, useRef, useState } from 'react'
import { coil } from './coil.ts'

export interface Socket { id: string; name: string; state: 'idle' | 'ringing' | 'answered' | 'done' | 'missed'; note?: string }
const SAID = { idle: 'Waiting', ringing: 'Ringing', answered: 'On the line', done: 'Answered', missed: 'No answer' } as const

/** Each shop is a socket. The cord goes to the one being called, and its lamp lights when it answers. */
export function Switchboard({ sockets, active }: { sockets: Socket[]; active?: string }) {
  const board = useRef<HTMLDivElement>(null)
  const [path, setPath] = useState('')
  useLayoutEffect(() => {
    const el = board.current!
    const draw = () => {
      const jack = active ? el.querySelector<HTMLElement>(`[data-jack="${CSS.escape(active)}"]`) : null
      if (!jack) return setPath('')
      const from = el.getBoundingClientRect(), to = jack.getBoundingClientRect()
      setPath(coil([from.width / 2, from.height - 14], [to.left - from.left + to.width / 2, to.top - from.top + to.height / 2], 28))
    }
    draw()
    const seen = new ResizeObserver(draw)
    seen.observe(el)
    return () => seen.disconnect()
  }, [active, sockets.length])
  return (
    <div ref={board} className="tc-board">
      <ul className="tc-sockets" aria-label="Switchboard">
        {sockets.map((s) => (
          <li key={s.id} className="h-full">
            <VStack gap={2} hAlign="center" vAlign="between" height="100%">
              <HStack gap={1.5} vAlign="center">
                <StatusDot variant={s.state === 'answered' ? 'warning' : s.state === 'ringing' ? 'warning' : s.state === 'done' ? 'accent' : 'neutral'} isPulsing={s.state === 'ringing'} label={SAID[s.state]} />
                <Text type="supporting">{s.note ?? SAID[s.state]}</Text>
              </HStack>
              <Text weight="semibold" justify="center" wordBreak="break-word" className="font-mono">{s.name}</Text>
              <span data-jack={s.id} className={`tc-jack ${s.id === active ? 'is-live' : ''}`} aria-hidden />
            </VStack>
          </li>
        ))}
      </ul>
      <div className="tc-operator" aria-hidden><span /></div>
      <svg className="tc-cord" aria-hidden>{path && <path key={active} d={path} pathLength={1} />}</svg>
    </div>
  )
}
