import type { RenderElement } from 'claude-code'

// Two pixels to a character. R skin, S shaded skin, D dial, W cream, K eye or finger hole, G telephone.
const COLORS: Record<string, string> = { R: '#e05a47', S: '#a5362f', D: '#f5b52e', W: '#fbf0dc', K: '#17120e', G: '#9fc0ea' }
const ASLEEP = [
  '.....RRRRRRR......',
  '...RRRSDDSRRRR....',
  '..RRRSDWWDSRRRR...',
  '..KKRSDWWDSRRRRR..',
  '..RRRRSDDSRRRRRRS.',
  '..RRWRRRRRRRRRRR.S',
  '.RR..WSRR..SRR....',
  'RR....SRR..SRR....',
]
const CALLING = [
  'GG...RRRRRRR......',
  'G..RRRSDDSRRRR....',
  'G..RRSDWWDSRRRR...',
  'GGRKRSDWWDSRRRRRS.',
  'RR.RRRSDDSRRRRRR.S',
  'RR.RWRRRRRRRRRRR..',
  '.RRR.WSRR..SRR....',
  '......SRR..SRR....',
]
/** Where the finger hole sits on the dial at each step of a turn: column, row. */
const HOLE = [[7, 1], [9, 2], [8, 4], [6, 3]]
export const ROWS = 4
export const FRAMES = 4
const WAVES = ['    ', '   (', '  ((', ' (((']
const SNORES = [['', '', ''], ['', '  z'], [' Z', '  z'], [' Z']]

/** Its ear is a telephone dial, as on the site, and turns during a call. */
export function draw(Box: any, Text: any, isCalling: boolean, n: number): RenderElement {
  const [hx, hy] = HOLE[n]!
  const art = isCalling ? CALLING.map((row, y) => (y === hy ? row.slice(0, hx) + 'K' + row.slice(hx! + 1) : row)) : ASLEEP
  const rows = Array.from({ length: ROWS }, (_, y) => {
    const runs: { text: string; color?: string; backgroundColor?: string }[] = []
    for (let x = 0; x < 18; x++) {
      const top = COLORS[art[y * 2]![x]!], low = COLORS[art[y * 2 + 1]![x]!]
      const color = top ?? low, backgroundColor = top && low && top !== low ? low : undefined
      const text = !color ? ' ' : top === low ? '█' : top ? '▀' : '▄', last = runs.at(-1)
      if (last && last.color === color && last.backgroundColor === backgroundColor) last.text += text
      else runs.push({ text, ...(color && { color }), ...(backgroundColor && { backgroundColor }) })
    }
    const air = isCalling ? (y === 0 ? WAVES[n]! : '') : (SNORES[n]![y] ?? '')
    return <Text><Text dimColor={!isCalling}>{air.padEnd(4)}</Text>{runs.map(({ text, ...style }) => <Text {...style}>{text}</Text>)}</Text>
  })
  return <Box flexDirection="column">{rows}</Box>
}
