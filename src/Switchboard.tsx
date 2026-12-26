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

/** Each shop is a socket. With `onPlug` the cord can be dragged to one. Each one being called has a cord, and its lamp lights when it answers. */
export function Switchboard({ sockets, active, onPlug }: { sockets: Socket[]; active?: string | string[]; onPlug?: (id: string) => void }) {
  const lines = Array.isArray(active) ? active : active === undefined ? [] : [active]
  return (
    <div className="tc-board">
      <ul className={`tc-sockets ${sockets.length === 4 ? 'is-four' : ''}`} aria-label="Switchboard">
        {sockets.map((s) => (
          <li key={s.id} className="h-full">
            <VStack gap={2} hAlign="center" vAlign="between" height="100%">
              <Lamp state={s.state} text={s.note} />
              <Text weight="semibold" justify="center" wordBreak="break-word">{s.name}</Text>
              <span data-jack={s.id} data-drop={onPlug && s.id} className={`tc-jack ${lines.includes(s.id) ? 'is-live' : ''} ${s.best ? 'is-best' : ''}`} aria-hidden />
            </VStack>
          </li>
        ))}
      </ul>
      <div className="tc-operator" aria-hidden><Mascot /><span data-operator /><i data-rest /></div>
      {/* A call to one shop at a time moves a single cord along. Several at once each get their own. */}
      {Array.isArray(active)
        ? lines.map((id) => <Cord key={id} from="[data-operator]" to={`[data-jack="${CSS.escape(id)}"]`} />)
        : <Cord from="[data-operator]" to={active ? `[data-jack="${CSS.escape(active)}"]` : onPlug && '[data-rest]'} onPlug={onPlug} />}
    </div>
  )
}
