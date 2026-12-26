import { Button } from '@astryxdesign/core/Button'
import { List, ListItem } from '@astryxdesign/core/List'
import { HStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { PhoneOutgoing } from 'lucide-react'
import { recommend, show, type Job } from '../shared/core.ts'
import { openSample } from './Home.tsx'
import { useData } from './store.ts'
import { go, Group, Nothing, Page, shortDate } from './ui.tsx'

export function JobRow({ j }: { j: Job }) {
  const { best, answered } = recommend(j)
  const active = j.shops.some((s) => s.status === 'calling' || s.status === 'queued')
  const chosen = j.shops.find((s) => s.id === j.chosen)
  const pq = j.questions.find((q) => q.kind === 'money')
  const top = chosen ?? best
  const price = top && pq && show(top.answer[pq.id], 'money')
  const state = active ? 'Calling now' : chosen ? `Chose ${chosen.name}` : answered ? `${answered} answered${best ? `, best is ${best.name}` : ''}` : j.shops.length ? 'Waiting for your go-ahead' : 'No shops yet'
  return (
    <ListItem label={j.what} description={[j.sample && 'Sample', state, j.place, shortDate(j.createdAt)].filter(Boolean).join(' · ')} onClick={() => go(`requests/${j.id}`)}
      endContent={active ? <StatusDot variant="accent" label="Calling" isPulsing /> : price ? <Text type="large" weight="semibold" hasTabularNumbers>{price}</Text> : undefined} />
  )
}

export function Requests() {
  const { jobs } = useData()
  const groups = [['Open', jobs.filter((j) => !j.chosen)], ['Decided', jobs.filter((j) => j.chosen)]] as const
  return (
    <Page title="Requests" sub="Everything you asked trunkcall to find out." actions={<Button label="New request" variant="primary" onClick={() => go('home')} />}>
      {!jobs.length && <Nothing icon={PhoneOutgoing} title="No requests yet" description="Say what you need, or watch a sample run." actions={<HStack><Button label="Play the sample" onClick={openSample} /></HStack>} />}
      {groups.map(([title, list]) => list.length > 0 && <Group key={title} title={title} count={list.length}><List hasDividers>{list.map((j) => <JobRow key={j.id} j={j} />)}</List></Group>)}
    </Page>
  )
}
