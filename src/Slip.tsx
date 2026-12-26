import { Button } from '@astryxdesign/core/Button'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { useState, type ReactNode } from 'react'
import { show, type Question, type Shop } from '../shared/core.ts'
import { recording } from './sample.ts'
import { say } from './voice.ts'

/** The line with the proving words marked. */
function Marked({ text, quote }: { text: string; quote: string }) {
  const at = text.toLowerCase().indexOf(quote.toLowerCase())
  if (at < 0) return <>“<mark>{quote}</mark>”</>
  return <>“{text.slice(0, at)}<mark>{text.slice(at, at + quote.length)}</mark>{text.slice(at + quote.length)}”</>
}

/** A typed call slip: the shop, what it said for each question, and on a tap, the words that prove it. */
export function Slip({ shop, questions, header, best, quotes = true, onHear }: { shop: Shop; questions: Question[]; header: ReactNode; best?: boolean; quotes?: boolean; onHear?: () => void }) {
  const [open, setOpen] = useState('')
  const at = shop.at ? new Date(shop.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : ''
  return (
    <VStack gap={3} className={`tc-slip ${best ? 'is-best' : ''}`}>
      {header}
      {questions.map((q) => {
        const f = shop.answer[q.id]
        if (!f) return shop.status === 'answered' ? <HStack key={q.id} hAlign="between" gap={3}><Text color="secondary">{q.label}</Text><Text color="secondary">Not confirmed</Text></HStack> : null
        const value = f.by === 'unsure' ? `Maybe ${show(f, q.kind)}` : show(f, q.kind)
        const line = shop.lines.find((l) => l.who === 'shop' && l.text.toLowerCase().includes(f.quote.toLowerCase()))
        const audio = shop.mode === 'sample' && line ? recording(line) : undefined
        const mine = f.by === 'you'
        return (
          <VStack key={q.id} gap={1}>
            <HStack hAlign="between" vAlign="center" gap={3}>
              <Text color="secondary">{q.label}</Text>
              {mine || !f.quote ? <Text weight="semibold" hasTabularNumbers>{value}</Text> : (
                <Button size="sm" variant={q.kind === 'money' ? 'secondary' : 'ghost'} label={value} aria-expanded={open === q.id}
                  tooltip={audio ? 'Hear the words' : 'Show the words'}
                  onClick={() => {
                    setOpen(open === q.id ? '' : q.id)
                    if (open !== q.id && audio && line) (onHear?.(), void say(line.text, 'device', 'hinglish', 'shop', audio))
                  }} />
              )}
            </HStack>
            {mine ? <Text type="supporting">Entered by you</Text> : open === q.id && line ? <Text as="p" wordBreak="break-word"><Marked text={line.text} quote={f.quote} /></Text> : quotes && <Text type="supporting" wordBreak="break-word">{`“${f.quote}”`}</Text>}
          </VStack>
        )
      })}
      {at && <Text type="supporting" color="secondary" hasTabularNumbers>{`Called at ${at}`}</Text>}
    </VStack>
  )
}
