import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'
import type { Call } from '../types'
import { draw, ROWS } from './art'

const call = atom({ plugin: 'trunkcall-elephant', key: 'call' } as const, null as Call)
/** Claude Code puts the name the person gave the connection in the middle, such as mcp__claude_ai_trunkcall__call_me. */
const TOOL = /^mcp__.*trunkcall.*__(call_business|call_person|call_me|get_call)$/i
/** Nobody may ever ask how a call went, so it goes back to sleep by itself. */
const LONGEST = 5 * 60_000

export const register: Register = on => {
  let last = 0

  // A reload stops the timer that would have ended a call.
  on('session.start', async ($, e, next) => {
    await update($, call, () => null)
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const tool = TOOL.exec(e.tool)?.[1]?.toLowerCase()
    const ran = await next(e)
    if (!tool || ran.deny !== undefined || ran.isError) return ran

    // The words are the ones server/mcp.ts answers with.
    const said = JSON.stringify(ran.result) ?? ''
    const who = (/Calling (.{1,130}?) now\. This is a real phone call/.exec(said) ?? /The call to (.{1,130}?) is not finished/.exec(said))?.[1]
    if (who) {
      const mine = ++last
      await update($, call, () => ({ who }))
      $.clock.after(LONGEST, async () => {
        if (mine === last) await update($, call, () => null)
      })
    } else if (tool === 'get_call') {
      last++
      await update($, call, () => null)
    }
    return ran
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.maxRows < ROWS) return next(e)
    const now = await read($, call)
    const words = now ? `On the phone with ${now.who}` : 'trunkcall is asleep'

    if (e.surface === 'terminal' || e.surface === 'desktop') {
      const { Box, Client, Text } = $.ui.resolve(e)
      return (
        <Box width={e.props.bodyColumns} justifyContent="flex-end" alignItems="flex-end" gap={1}>
          <Text dimColor={!now} wrap="truncate">{words}</Text>
          <Box mono flexShrink={0}>
            <Client key={now ? 'calling' : 'asleep'} module="./elephant.tsx" props={{ isCalling: !!now }} width={22} />
          </Box>
        </Box>
      )
    }
    // These two surfaces cannot animate.
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column" alignItems="flex-end">
        <Box mono>{draw(Box, Text, !!now, 1)}</Box>
        <Text dimColor={!now}>{words}</Text>
      </Box>
    )
  })
}
