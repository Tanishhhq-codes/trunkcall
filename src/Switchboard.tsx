import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { Cord } from './Cord.tsx'
import { Mascot } from './Elephant.tsx'

export interface Socket { id: string; name: string; state: 'idle' | 'ringing' | 'answered' | 'done' | 'missed'; note?: string; best?: boolean }
const SAID = { idle: 'Waiting', ringing: 'Ringing', answered: 'On the line', done: 'Answered', missed: 'No answer' } as const

/** A lamp and, always, the word for it. */
export const Lamp = ({ state, text }: { state: Socket['state']; text?: string }) => (
  <HStack gap={1.5} vAlign="center"><span className={`tc-lamp is-${state}`} aria-hidden /><Text type="supporting">{text ?? SAID[state]}</Text></HStack>
)

/** Each shop is a socket. With `onPlug` the cord can be dragged to one. The cord goes to the one being called, and its lamp lights when it answers. */
export function Switchboard({ sockets, active, onPlug }: { sockets: Socket[]; active?: string; onPlug?: (id: string) => void }) {
  return (
    <div className="tc-board">
      <ul className="tc-sockets" aria-label="Switchboard">
        {sockets.map((s) => (
          <li key={s.id} className="h-full">
            <VStack gap={2} hAlign="center" vAlign="between" height="100%">
              <Lamp state={s.state} text={s.note} />
              <Text weight="semibold" justify="center" wordBreak="break-word">{s.name}</Text>
              <span data-jack={s.id} data-drop={onPlug && s.id} className={`tc-jack ${s.id === active ? 'is-live' : ''} ${s.best ? 'is-best' : ''}`} aria-hidden />
            </VStack>
          </li>
        ))}
      </ul>
      <div className="tc-operator" aria-hidden><Mascot /><span data-operator /><i data-rest /></div>
      <Cord from="[data-operator]" to={active ? `[data-jack="${CSS.escape(active)}"]` : onPlug && '[data-rest]'} onPlug={onPlug} />
    </div>
  )
}
