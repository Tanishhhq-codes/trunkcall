import { Button } from '@astryxdesign/core/Button'
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { List, ListItem } from '@astryxdesign/core/List'
import { MoreMenu } from '@astryxdesign/core/MoreMenu'
import { HStack, StackItem } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { DateInput } from '@astryxdesign/core/DateInput'
import { ListChecks } from 'lucide-react'
import { useState } from 'react'
import { addDays, clockTime, dialable, isDue, type Question, type Task } from '../shared/core.ts'
import { askAgain } from './caller.ts'
import { addJob, addTask, current, editTask, newJob, newShop, removeTask, today, useData } from './store.ts'
import { dayName, go, Group, Nothing, Page } from './ui.tsx'

/** A follow-up call is a small request of its own: same shop, one question. It still needs your go-ahead. */
function callAgain(t: Task) {
  const job = current().jobs.find((j) => j.id === t.from)
  const shop = job?.shops.find((s) => s.id === t.shop)
  if (!job || !shop) return
  if (t.again && isDue(t, today())) askAgain(job.id, shop.id)
  if (t.who === 'me') return go(`requests/${job.id}`)
  const q: Question = { id: 'done', label: 'Done', kind: 'yesno', hi: `aapne kaha tha: ${t.title}. Kya yeh ho gaya`, en: `whether this is done: ${t.title}` }
  const when: Question = { id: 'when', label: 'When', kind: 'time', hi: 'agar nahi, toh kab tak ho jayega', en: 'if not, when it will be' }
  const j = newJob({ what: `${job.what} (follow-up)`, place: job.place, questions: [q, when], count: 1, shops: [newShop({ name: shop.name, phone: shop.phone })] })
  addJob(j)
  go(`requests/${j.id}`)
}

export function TaskRow({ t }: { t: Task }) {
  const { jobs } = useData()
  const day = today()
  const job = jobs.find((j) => j.id === t.from)
  const facts = [t.who !== 'me' && t.who, t.due && `${dayName(t.due, day)}${t.at ? `, ${clockTime(t.at)}` : ''}`, t.again && !t.at && 'They gave no time', job?.what, job?.sample && 'Sample'].filter(Boolean).join(' · ')
  const canCall = !t.done && job && !job.sample && t.shop && (t.who === 'me' || dialable(job.shops.find((s) => s.id === t.shop)?.phone ?? ''))
  const again = !!t.again && isDue(t, day) && !job?.chosen
  return (
    <ListItem
      align="first-line"
      startContent={<CheckboxInput label={`${t.done ? 'Reopen' : 'Mark done'}: ${t.title}`} isLabelHidden value={t.done} onChange={(v) => editTask(t.id, { done: v })} />}
      label={<Text hasStrikethrough={t.done} color={t.done ? 'secondary' : 'primary'} wordBreak="break-word">{t.title}</Text>}
      description={facts ? <HStack gap={2} vAlign="center">{!t.done && t.due && t.due < day && <StatusDot variant="error" label="Overdue" />}<Text type="supporting" wordBreak="break-word">{facts}</Text></HStack> : undefined}
      endContent={
        <HStack gap={1} vAlign="center">
          {canCall && <Button size="sm" variant={again ? 'primary' : undefined} label={again ? 'Call again' : t.who === 'me' ? 'Open' : 'Ask them'} onClick={() => callAgain(t)} />}
          <MoreMenu size="sm" label={`More for ${t.title}`} items={[
            ...(t.due && !t.done ? [{ label: 'Move to tomorrow', onClick: () => editTask(t.id, { due: addDays(day, 1), at: t.at && `${addDays(day, 1)}${t.at.slice(10)}` }) }, { label: 'Add to Google Calendar', onClick: () => void open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(t.title)}&dates=${t.due!.replace(/-/g, '')}/${addDays(t.due!, 1).replace(/-/g, '')}`, '_blank', 'noopener') }] : []),
            { label: 'Delete', onClick: () => removeTask(t.id) },
          ]} />
        </HStack>
      }
    />
  )
}

export function FollowUps() {
  const { tasks } = useData()
  const [title, setTitle] = useState('')
  const [due, setDue] = useState<string>()
  const day = today()
  const open = tasks.filter((t) => !t.done).sort((a, b) => (a.at ?? a.due ?? '9').localeCompare(b.at ?? b.due ?? '9'))
  const groups = [['Due now', open.filter((t) => isDue(t, day))], ['Promised by others', open.filter((t) => t.who !== 'me' && !isDue(t, day))], ['Yours', open.filter((t) => t.who === 'me' && !isDue(t, day))], ['Done', tasks.filter((t) => t.done)]] as const
  const add = () => {
    if (!title.trim()) return
    addTask({ title: title.trim().slice(0, 140), who: 'me', due: due ?? null })
    setTitle('')
    setDue(undefined)
  }
  return (
    <Page title="Follow-ups" sub="What shops promised on a call, and what you still have to do.">
      <HStack gap={3} vAlign="end" wrap="wrap">
        <StackItem size="fill" className="min-w-48"><TextInput label="Add a reminder" value={title} onChange={setTitle} onEnter={add} placeholder="Pick up the bike" /></StackItem>
        <DateInput label="When" value={due as never} onChange={(v) => setDue(v as string | undefined)} />
        <Button label="Add" isDisabled={!title.trim()} onClick={add} />
      </HStack>
      {!tasks.length && <Nothing icon={ListChecks} title="Nothing to follow up" description="When a shop says “kal bhej dunga”, trunkcall writes it down here and reminds you." />}
      {groups.map(([name, list]) => list.length > 0 && <Group key={name} title={name} count={list.length}><List hasDividers>{list.map((t) => <TaskRow key={t.id} t={t} />)}</List></Group>)}
    </Page>
  )
}
