/** Live captions on a strip of paper that feeds past as the words are said, like the tape from a telegraph. With reduced motion the line is simply shown. */
import { VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { CUES } from './hear-cues.ts'
import { phrases, type Scenario } from './hear.ts'

export function CaptionTape({ s, at, note }: { s: Scenario; at: number; note?: string }) {
  const all = phrases(s), cues = CUES[s.id]!
  const still = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const last = useRef<HTMLSpanElement>(null)
  const x = useMotionValue(0)
  const now = Math.max(0, cues.findLastIndex(([from]) => from <= at))
  const [from, to] = cues[now]!
  const words = all[now]!.caption.split(' ')
  const heard = Math.max(1, Math.min(words.length, Math.ceil(((at - from) / (to - from)) * words.length)))
  const name = (i: number) => (all[i]!.who === 'rova' ? 'trunkcall' : s.shop)
  useLayoutEffect(() => {
    if (note !== undefined || still || !last.current) return
    // Keep the newest word at the print head, three quarters of the way along.
    const goal = root.current!.clientWidth * 0.76 - last.current.offsetLeft - last.current.offsetWidth
    const run = animate(x, goal, { type: 'spring', stiffness: 90, damping: 22 })
    return () => run.stop()
  }, [now, heard, s, note, still])
  const turn = all.filter((p) => p.turn === all[now]!.turn).map((p) => p.caption).join(' ')
  const english = all.filter((p) => p.turn === all[now]!.turn).map((p) => p.english).join(' ')
  return (
    <>
    <div className={`tc-tape ${still ? 'is-still' : ''}`} ref={root}>
      {note !== undefined ? <p className="tc-tape-note">{note}</p> : (
        <>
          <p className={`tc-hear-caption ${still ? '' : 'sr-only'}`}><b className="tc-who">{name(now)}</b> {turn}</p>
          {!still && <b className={`tc-who is-pinned ${all[now]!.who === 'shop' ? 'is-shop' : ''}`} aria-hidden>{name(now)}</b>}
          {!still && (
            <motion.p className="tc-feed" style={{ x }} aria-hidden>
              {all.slice(0, now + 1).map((p, i) => {
                const said = i < now ? p.caption : words.slice(0, heard).join(' ')
                return (
                  <span key={i} className={p.turn === all[now]!.turn ? '' : 'is-past'}>
                    {all[i - 1]?.turn !== p.turn && <b className={`tc-who ${p.who === 'shop' ? 'is-shop' : ''}`}>{name(i)}</b>}
                    <span ref={i === now ? last : undefined}>{`${said} `}</span>
                  </span>
                )
              })}
            </motion.p>
          )}
        </>
      )}
    </div>
    {note === undefined && <VStack className="mx-auto w-full max-w-7xl px-5 pt-4 sm:px-8"><Text as="p" color="secondary">{`In English: ${english}`}</Text></VStack>}
    </>
  )
}
