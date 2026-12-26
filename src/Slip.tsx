import { Button } from '@astryxdesign/core/Button'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { RotateCcw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { show, type Question, type Shop } from '../shared/core.ts'
import { recording } from './sample.ts'
import { Paper } from './Paper.tsx'
import { Stamp, Typed } from './Stamp.tsx'
import { say } from './voice.ts'

/** The line with the proving words marked. */
function Marked({ text, quote }: { text: string; quote: string }) {
  const at = text.toLowerCase().indexOf(quote.toLowerCase())
  if (at < 0) return <>“<mark>{quote}</mark>”</>
  return <>“{text.slice(0, at)}<mark>{text.slice(at, at + quote.length)}</mark>{text.slice(at + quote.length)}”</>
}

/** One line of a slip: what was asked, dots, what the shop said, and its words with a stamp under them. */
export function SlipRow({ label, value, words, sure, fresh, onTap, tapWord, expanded }: { label: string; value?: string; words?: ReactNode; sure?: boolean; fresh?: boolean; onTap?: () => void; tapWord?: string; expanded?: boolean }) {
  return (
    <VStack gap={1} className="tc-row">
      <HStack vAlign="center" className="min-h-9">
        <Text>{label}</Text>
        <span className="tc-dots" aria-hidden />
        {!value ? <Text color="secondary">Waiting</Text> : onTap ? (
          <Button size="md" className={fresh ? 'tc-stamped' : ''} label={tapWord ? `${value} ${tapWord}` : value} aria-expanded={expanded} onClick={onTap}>
            <HStack gap={2} vAlign="center" as="span">{tapWord && <RotateCcw size={14} aria-hidden />}<Text weight="bold" hasTabularNumbers><Typed text={value} on={fresh} /></Text>{tapWord && <Text type="supporting" color="secondary">{tapWord}</Text>}</HStack>
          </Button>
        ) : <Text weight="bold" type="large" hasTabularNumbers className={fresh ? 'tc-stamped' : ''}><Typed text={value} on={fresh} /></Text>}
      </HStack>
      {words && (
        <HStack gap={3} vAlign="start" hAlign="between">
          <Text type="supporting" color="secondary" wordBreak="break-word">{words}</Text>
          {sure !== undefined && <Stamp sure={sure} fresh={fresh} />}
        </HStack>
      )}
    </VStack>
  )
}

/** A typed call slip: the shop, what it said for each question, and on a tap, the words that prove it. */
export function Slip({ shop, questions, header, best, quotes = true, currency, onHear }: { shop: Shop; questions: Question[]; header: ReactNode; best?: boolean; quotes?: boolean; currency?: string; onHear?: () => void }) {
  const [open, setOpen] = useState('')
  const at = shop.at ? new Date(shop.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''
  return (
    <Paper best={best}>
      {header}
      {questions.map((q) => {
        const f = shop.answer[q.id]
        if (!f) return shop.status === 'answered' ? <SlipRow key={q.id} label={q.label} value="Not confirmed" /> : null
        const value = f.by === 'unsure' ? `Maybe ${show(f, q.kind, currency)}` : show(f, q.kind, currency)
        const line = shop.lines.find((l) => l.who === 'shop' && l.text.toLowerCase().includes(f.quote.toLowerCase()))
        const audio = shop.mode === 'sample' && line ? recording(line) : undefined
        if (f.by === 'you' || !f.quote) return <SlipRow key={q.id} label={q.label} value={value} words={f.by === 'you' ? 'Entered by you' : undefined} />
        return (
          <SlipRow key={q.id} label={q.label} value={value} sure={f.by === 'shop'} expanded={open === q.id}
            words={open === q.id && line ? <>{line.own && <>“{line.own}” </>}<Marked text={line.text} quote={f.quote} />{f.p !== undefined && ` Prism: ${Math.round(f.p * 100)}% sure it was a firm answer.`}</> : quotes ? `“${f.quote}”` : audio ? 'Tap to hear it' : 'Tap for the words'}
            onTap={() => {
              setOpen(open === q.id ? '' : q.id)
              if (open !== q.id && audio && line) (onHear?.(), void say(line.text, 'device', 'hinglish', 'shop', audio))
            }} />
        )
      })}
      {at && <Text type="supporting" color="secondary" hasTabularNumbers>{`Called at ${at}`}</Text>}
    </Paper>
  )
}
