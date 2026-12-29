import { CommandPalette } from '@astryxdesign/core/CommandPalette'
import { createStaticSource } from '@astryxdesign/core/Typeahead'
import { useMemo } from 'react'
import { useData } from './store.ts'
import { go } from './ui.tsx'

const PLACES = [['home', 'New call'], ['try', 'Try it'], ['requests', 'Calls'], ['people', 'People'], ['followups', 'Follow-ups'], ['memory', 'Memory'], ['how', 'How it works'], ['mcp', 'MCP: use it from Claude or Codex']] as const

export default function Palette({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const { jobs } = useData()
  const source = useMemo(() => createStaticSource([
    ...PLACES.map(([id, label]) => ({ id, label })), { id: 'settings', label: 'Settings' }, { id: 'privacy', label: 'Privacy' }, { id: 'terms', label: 'Terms of use' },
    ...jobs.map((j) => ({ id: `requests/${j.id}`, label: j.place ? `${j.what}, ${j.place}` : j.what })),
  ]), [jobs])
  return <CommandPalette isOpen={isOpen} onOpenChange={onOpenChange} searchSource={source} label="Search trunkcall" onValueChange={(to) => (onOpenChange(false), go(to))} />
}
