import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Button } from '@astryxdesign/core/Button'
import { IconButton } from '@astryxdesign/core/IconButton'
import { List, ListItem } from '@astryxdesign/core/List'
import { HStack, StackItem } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { X } from 'lucide-react'
import { useState } from 'react'
import { history, type Data, type Shop } from '../shared/core.ts'
import { clear, forgetAll, remember, update, useData } from './store.ts'
import { go, Group, Page, shortDate } from './ui.tsx'
import { useHealth } from './health.ts'
import { post } from './voice.ts'

type Kind = Exclude<keyof Data, 'settings'>
const KINDS: [Kind, string][] = [['jobs', 'Requests and calls'], ['tasks', 'Follow-ups'], ['memories', 'Notes'], ['contacts', 'Contacts'], ['messages', 'Messages to people'], ['log', 'What you approved']]

export function Memory() {
  const d = useData()
  const personal = useHealth()?.personal
  const [text, setText] = useState('')
  /** For real calls, contacts are also saved on your own server, so clearing must reach that copy too. */
  const wipe = (k: Kind | 'all') => {
    const { code } = d.settings
    if (personal && code && (k === 'all' || k === 'contacts')) for (const c of d.contacts) void post('contacts', { code, remove: c.id }).catch(() => {})
    if (k === 'all') forgetAll()
    else clear(k)
  }
  const [clearing, setClearing] = useState<Kind | 'all'>()
  // One row per shop that ever answered, with everything it said.
  const shops = new Map<string, Shop>()
  for (const j of d.jobs) if (!j.sample) for (const s of j.shops) if (s.status === 'answered' && !shops.has(s.name.toLowerCase())) shops.set(s.name.toLowerCase(), s)
  const save = () => {
    if (!text.trim()) return
    remember(text.trim().slice(0, 200))
    setText('')
  }
  const download = () => {
    const { code: _, ...settings } = d.settings
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...d, settings }, null, 2)], { type: 'application/json' }))
    a.download = 'trunkcall-memory.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const kept = KINDS.filter(([k]) => d[k].length)
  const name = KINDS.find(([k]) => k === clearing)?.[1]
  return (
    <Page title="Memory" sub="Every shop that answered, and what it said. Kept in this browser." width={768} actions={kept.length > 0 && <Button label="Download a copy" onClick={download} />}>
      <Group title="Shops you know" count={shops.size}>
        {shops.size ? (
          <List hasDividers>
            {[...shops.values()].map((s) => {
              const past = history(d.jobs, s)
              return <ListItem key={s.id} label={s.name} onClick={() => go(`requests/${past[0]!.job.id}`)} description={<Text type="supporting">{past.slice(0, 3).map((p) => `${p.text}, ${shortDate(p.at)}${p.chosen ? ' (chosen)' : ''}`).join(' · ')}</Text>} endContent={s.phone ? <Text type="supporting">{s.phone}</Text> : undefined} />
            })}
          </List>
        ) : <Text as="p" color="secondary">After the first call, prices and promises appear here. Next time you ask, trunkcall starts with what it already knows.</Text>}
      </Group>
      <Group title="Notes" count={d.memories.length}>
        <HStack gap={2} vAlign="end">
          <StackItem size="fill"><TextInput label="Something to keep in mind" value={text} onChange={setText} onEnter={save} placeholder="My bike is a 2021 Splendor" /></StackItem>
          <Button label="Remember" isDisabled={!text.trim()} onClick={save} />
        </HStack>
        {d.memories.length > 0 && <List hasDividers>{d.memories.map((m) => <ListItem key={m.id} label={<Text wordBreak="break-word">{m.text}</Text>} endContent={<IconButton size="sm" variant="ghost" label={`Forget: ${m.text}`} icon={<X />} onClick={() => update((x) => ({ ...x, memories: x.memories.filter((y) => y.id !== m.id) }))} />} />)}</List>}
      </Group>
      {d.log.length > 0 && <Group title="What you approved"><List hasDividers>{d.log.slice(0, 10).map((l, i) => <ListItem key={i} label={<Text wordBreak="break-word">{l.text}</Text>} description={new Date(l.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} />)}</List></Group>}
      {(kept.length > 0 || !!(d.settings.name || d.settings.mine || d.settings.code)) && <Group title="Clear">
        <List hasDividers>{kept.map(([k, label]) => <ListItem key={k} label={label} description={`${d[k].length} saved`} endContent={<Button size="sm" variant="ghost" label={`Clear ${label.toLowerCase()}`} onClick={() => setClearing(k)} />} />)}</List>
        <HStack><Button label="Forget everything" variant="destructive" onClick={() => setClearing('all')} /></HStack>
      </Group>}
      <AlertDialog isOpen={!!clearing} onOpenChange={() => setClearing(undefined)} title={clearing === 'all' ? 'Forget everything?' : `Clear ${name?.toLowerCase()}?`} description={`${clearing === 'all' ? 'This also resets your name, calling code and settings. ' : ''}This cannot be undone. Download a copy first if you may want it back.`} actionLabel={clearing === 'all' ? 'Forget it all' : 'Clear'} onAction={() => (clearing && wipe(clearing), setClearing(undefined))} />
    </Page>
  )
}
