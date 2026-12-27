import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Heading } from '@astryxdesign/core/Heading'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { Link } from '@astryxdesign/core/Link'
import { List, ListItem } from '@astryxdesign/core/List'
import { MoreMenu } from '@astryxdesign/core/MoreMenu'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Token } from '@astryxdesign/core/Token'
import { useEffect, useRef, useState } from 'react'
import type { Places } from '../server/places.ts'
import { callingHours, callable, clockTime, history, isDue, openingLine, recommend, show, similar, type Fact, type Job, type Lang, type Question, type Shop, type Status } from '../shared/core.ts'
import { currencyName, money } from '../shared/money.ts'
import { askAgain, readCall, work } from './caller.ts'
import { callVoice, spokenBy, voiceOf, VOICES } from '../shared/voices.ts'
import { useHealth } from './health.ts'
import { Practice } from './Practice.tsx'
import { addTask, editJob, editShop, id, newShop, note, removeJob, setSettings, today, useData } from './store.ts'
import { Stage } from './Stage.tsx'
import { ShareSlip } from './ShareSlip.tsx'
import { Slip } from './Slip.tsx'
import { Transcript } from './Transcript.tsx'
import { dayName, far, go, Group, Page, shortDate } from './ui.tsx'
import { post } from './voice.ts'

const STATUS: Record<Status, readonly ['success' | 'warning' | 'error' | 'accent' | 'neutral', string]> = {
  new: ['neutral', 'Not called'], queued: ['neutral', 'Waiting'], calling: ['accent', 'On the call'], answered: ['success', 'Answered'],
  no_answer: ['warning', 'No answer'], call_later: ['warning', 'Asked to call later'], wrong_number: ['error', 'Wrong number'], refused: ['error', 'Asked not to be called'], failed: ['error', 'Did not go through'],
}
const facts = (s: Shop) => [s.rating && `${s.rating} ★${s.ratings ? ` (${s.ratings})` : ''}`, s.km !== undefined && far(s.km), s.phone || 'No phone number'].filter(Boolean).join(' · ')

/** Answers you type are marked as yours, never passed off as the shop's words. */
function Edit({ job, shop, close }: { job: Job; shop: Shop; close: () => void }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(job.questions.map((q) => [q.id, String(shop.answer[q.id]?.value ?? '')])))
  const save = () => {
    const answer: Record<string, Fact> = {}
    for (const q of job.questions) {
      const text = v[q.id]!.trim().slice(0, 80)
      const old = shop.answer[q.id]
      const value = q.kind === 'money' ? Number(text.replace(/[^\d.]/g, '')) : q.kind === 'yesno' && /^(y|yes|haan)$/i.test(text) ? 'Yes' : q.kind === 'yesno' && /^(n|no|nahi)$/i.test(text) ? 'No' : text
      if (value) answer[q.id] = old && old.value === value && old.by !== 'unsure' ? old : { value, quote: '', by: 'you' }
    }
    editShop(job.id, shop.id, { answer, status: 'answered', at: shop.at ?? new Date().toISOString(), note: undefined })
    close()
  }
  return (
    <Dialog isOpen onOpenChange={close} width={440} purpose="form">
      <Layout height="auto" header={<DialogHeader title={`Correct ${shop.name}`} onOpenChange={close} />}
        content={<LayoutContent padding={4}><VStack gap={4}>{job.questions.map((q) => <TextInput key={q.id} label={q.kind === 'money' ? `${q.label} in ${currencyName(job.currency ?? 'INR')}` : q.label} value={v[q.id]!} onChange={(x) => setV((o) => ({ ...o, [q.id]: x }))} placeholder={q.kind === 'yesno' ? 'Yes or no' : undefined} />)}</VStack></LayoutContent>}
        footer={<LayoutFooter><HStack hAlign="end" gap={2}><Button label="Cancel" variant="ghost" onClick={close} /><Button label="Save" variant="primary" onClick={save} /></HStack></LayoutFooter>}
      />
    </Dialog>
  )
}

/** Where to look, and who turned up. */
function Find({ job, act }: { job: Job; act: (sid: string, as: 'practice' | 'you') => void }) {
  const { settings, jobs } = useData()
  const [what, setWhat] = useState(job.search || job.what)
  const [near, setNear] = useState(job.place)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [adding, setAdding] = useState(false)
  const began = useRef(false)

  const search = async (at?: [number, number]) => {
    if (busy || !what.trim() || (!at && !near.trim())) return
    setBusy(true)
    setError('')
    try {
      const { places, source, around } = await post<Places>('places', { what, near, at, km: 8 })
      if (!places.length) setError(`No match for “${what}” on the map near ${around}. Try a plainer word, or look the shops up on Google Maps and add them.`)
      if (!at) setSettings({ place: near.trim() })
      editJob(job.id, (j) => {
        const kept = j.shops.filter((s) => s.status !== 'new' || !s.map)
        const fresh = places.filter((p) => !kept.some((s) => s.name === p.name)).map((p) => newShop({ name: p.name.slice(0, 60), phone: p.phone, km: p.km, rating: p.rating, ratings: p.ratings, address: p.address, map: p.map, picked: false }))
        // Shops you know come first, then those that can be called, then the better rated or nearer ones.
        // A rating counts for more the more people gave it: one 5-star review is pulled towards an average 4.
        const trust = (s: Shop) => (s.rating ? (s.rating * (s.ratings ?? 0) + 4 * 10) / ((s.ratings ?? 0) + 10) : 0)
        const rank = (s: Shop) => (history(jobs, s).length ? 1000 : 0) + (callable(job, s.phone) ? 100 : 0) + trust(s) * 5 - (s.km ?? 0)
        fresh.sort((a, b) => rank(b) - rank(a))
        let left = Math.max(0, j.count - kept.filter((s) => s.picked).length)
        return { place: at ? 'Near you' : near.trim(), search: what.trim(), source, shops: [...kept, ...fresh.slice(0, 10).map((s) => (left > 0 && (callable(j, s.phone) || (j.currency ?? 'INR') !== 'INR') ? (left--, { ...s, picked: true }) : s))] }
      })
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }
  // The place was already in your request, so there is nothing left to ask before looking.
  useEffect(() => {
    if (began.current || job.shops.length || !job.search || !job.place) return
    began.current = true
    void search()
  }, [])
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => void search([p.coords.latitude, p.coords.longitude]), () => setError('Location is not available. Type an area instead.'), { timeout: 10_000 })
  const add = () => {
    if (!name.trim()) return
    editJob(job.id, (j) => ({ shops: [...j.shops, newShop({ name: name.trim().slice(0, 60), phone: phone.trim().slice(0, 20) })] }))
    setName('')
    setPhone('')
  }
  return (
    <VStack gap={4}>
      <HStack gap={3} vAlign="end" wrap="wrap">
        <StackItem size="fill" className="min-w-40"><TextInput label="Who to look for" value={what} onChange={setWhat} onEnter={() => void search()} /></StackItem>
        <StackItem size="fill" className="min-w-40"><TextInput label="Area or city" value={near} onChange={setNear} onEnter={() => void search()} placeholder={settings.place || 'Your city'} /></StackItem>
        <Button label={job.shops.length ? 'Search again' : 'Find numbers'} variant={job.shops.length ? 'secondary' : 'primary'} isLoading={busy} isDisabled={!what.trim() || !near.trim()} onClick={() => void search()} />
        <Button label="Use my location" variant="ghost" isDisabled={busy} onClick={locate} />
      </HStack>
      {error && <Banner status="warning" title={error} />}
      {job.shops.length > 0 && (
        <List hasDividers>
          {job.shops.map((s) => {
            const [before] = history(jobs, s, job.id)
            return (
              <ListItem key={s.id} align="first-line"
                startContent={<CheckboxInput label={`Call ${s.name}`} isLabelHidden value={s.picked} onChange={(v) => editShop(job.id, s.id, { picked: v })} />}
                label={<Text weight="semibold" wordBreak="break-word">{s.name}</Text>}
                description={
                  <VStack gap={0.5}>
                    <Text type="supporting">{facts(s)}</Text>
                    {before && <Text>{`Told you ${before.text} on ${shortDate(before.at)}${before.chosen ? '. You chose them' : ''}.`}</Text>}
                    {s.note && <Text type="supporting">{s.note}</Text>}
                  </VStack>
                }
                endContent={<MoreMenu size="sm" label={`More for ${s.name}`} items={[
                  ...(s.map ? [{ label: 'Open the map', onClick: () => void open(s.map, '_blank', 'noopener') }] : []),
                  { label: 'I called them myself', onClick: () => act(s.id, 'you') },
                  { label: 'Practise this call', onClick: () => act(s.id, 'practice') },
                  { label: 'Remove', onClick: () => editJob(job.id, (j) => ({ shops: j.shops.filter((x) => x.id !== s.id) })) },
                ]} />} />
            )
          })}
        </List>
      )}
      {job.source && <Text type="supporting">{job.source === 'google' ? 'Shop details from Google Maps.' : job.source === 'tomtom' ? 'Shop details © TomTom. Missing a number? Find it on Google Maps and add it below.' : <>Shop details © <Link href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</Link>. Many shops have no number there. Find them on Google Maps and add them below.</>}</Text>}
      {adding ? (
        <HStack gap={3} vAlign="end" wrap="wrap">
          <StackItem size="fill" className="min-w-40"><TextInput label="Name" value={name} onChange={setName} onEnter={add} /></StackItem>
          <StackItem size="fill" className="min-w-40"><TextInput label="Phone" type="tel" value={phone} onChange={setPhone} onEnter={add} /></StackItem>
          <Button label="Add" isDisabled={!name.trim()} onClick={add} />
        </HStack>
      ) : (
        <HStack gap={2} wrap="wrap">
          <Button size="sm" variant="ghost" label="Add a number I know" onClick={() => setAdding(true)} />
          {/* Free map data lists few shop numbers. Google Maps nearly always has them, so send people there to copy one in. */}
          {job.source !== 'google' && (near.trim() || job.place) && <Button size="sm" variant="ghost" label="Find numbers on Google Maps" onClick={() => (setAdding(true), void open(`https://www.google.com/maps/search/${encodeURIComponent(`${what.trim() || job.what} near ${near.trim() || job.place}`)}`, '_blank', 'noopener'))} />}
        </HStack>
      )}
    </VStack>
  )
}

/** Exactly who will be called and what will be said. Nothing dials before this is approved. */
function GoAhead({ job, practise }: { job: Job; practise: (s: Shop) => void }) {
  const { settings: s } = useData()
  const health = useHealth()
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const picked = job.shops.filter((x) => x.picked && x.status === 'new')
  const live = !!health?.calls && !job.sample
  const reachable = picked.filter((x) => callable(job, x.phone))
  const addQ = () => {
    if (!extra.trim()) return
    const label = extra.trim().slice(0, 60)
    editJob(job.id, (j) => ({ questions: [...j.questions, { id: id(), label, kind: 'text', hi: label, en: label } satisfies Question] }))
    setExtra('')
  }
  /** The server saves each yes, for this number and these words only. Without one it dials nobody. */
  const start = async () => {
    const go = job.sample ? picked : reachable
    let given: { id?: string; error?: string }[] = go.map(() => ({ id: 'sample' }))
    if (!job.sample) {
      setBusy(true)
      setError('')
      try {
        given = (await post<{ approvals: typeof given }>('approve', { shops: go.map((x) => ({ name: x.name, phone: x.phone })), what: job.what, questions: job.questions, lang: s.lang, name: s.name, voice: s.speaker, code: s.code })).approvals
      } catch (e) {
        return setError((e as Error).message)
      } finally {
        setBusy(false)
      }
    }
    const yes = go.filter((_, i) => given[i]?.id)
    if (yes.length) note(`Approved calling ${yes.map((x) => x.name).join(', ')} about ${job.what}`)
    editJob(job.id, (j) => ({ shops: j.shops.map((x) => {
      const got = given[go.findIndex((y) => y.id === x.id)]
      return !got ? x : got.id ? { ...x, status: 'queued', approval: got.id, note: undefined } : { ...x, picked: false, note: got.error }
    }) }))
    work()
  }
  if (!picked.length) return null
  const names = picked.map((x) => x.name)
  return (
    <Card padding={8}>
      <VStack gap={5}>
        <VStack gap={2}>
          <Heading level={2} type="display-3" textWrap="balance">{names.length > 1 ? `Call these ${names.length} shops?` : `Call ${names[0]}?`}</Heading>
          {names.length > 1 && <Text as="p" color="secondary" textWrap="pretty">{`${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}</Text>}
        </VStack>
        <VStack gap={2}>
          <Text type="label">trunkcall will ask about</Text>
          <HStack gap={2} wrap="wrap">
            {job.questions.map((q) => <Token key={q.id} label={q.label} onRemove={job.questions.length > 1 && !job.sample ? () => editJob(job.id, (j) => ({ questions: j.questions.filter((x) => x.id !== q.id) })) : undefined} />)}
          </HStack>
          {!job.sample && job.questions.length < 6 && (
            <HStack gap={2} vAlign="end"><StackItem size="fill"><TextInput label="Add a question" isLabelHidden placeholder="Ask something else too" value={extra} onChange={setExtra} onEnter={addQ} /></StackItem><Button label="Add" isDisabled={!extra.trim()} onClick={addQ} /></HStack>
          )}
        </VStack>
        {!job.sample && (
          <HStack gap={4} vAlign="end" wrap="wrap">
            <StackItem size="fill" className="min-w-40"><TextInput label="Calling on behalf of" value={s.name} onChange={(v) => setSettings({ name: v.slice(0, 40) })} placeholder="Your name" /></StackItem>
            <SegmentedControl label="Language to start in" value={s.lang} onChange={(v) => setSettings({ lang: v as Lang })}><SegmentedControlItem value="hinglish" label="Hinglish" /><SegmentedControlItem value="en" label="English" /></SegmentedControl>
          </HStack>
        )}
        <VStack gap={1}>
          <Text type="label">It starts every call with</Text>
          <Text as="p" type="large" weight="semibold" color="accent" textWrap="pretty" className="rounded-container border border-[var(--color-border)] p-4">{`“${spokenBy(job.sample ? VOICES[0]! : live ? callVoice(s.speaker, health?.voices?.shop) : voiceOf(s.speaker), openingLine(job, job.sample ? 'hinglish' : s.lang, job.sample ? '' : s.name, job.sample ? '' : names[0]))}”`}</Text>
        </VStack>
        {job.sample ? <HStack><Button size="lg" label="Approve and hear the calls" variant="primary" onClick={() => void start()} /></HStack>
          : live ? (
            <VStack gap={2}>
              <HStack gap={2} wrap="wrap">
                {reachable.length > 0 && <Button label={`Approve ${reachable.length === 1 ? 'this call' : `these ${reachable.length} calls`}`} size="lg" variant="primary" isLoading={busy} isDisabled={!reachable.length || !callingHours(new Date(), health?.until) || !s.code || !s.name.trim()} onClick={() => void start()} />}
                <Button label={`Practise with ${names[0]}`} size="lg" variant={reachable.length ? 'ghost' : 'primary'} onClick={() => practise(picked[0]!)} />
              </HStack>
              {error && <Banner status="warning" title={error} />}
              <Text type="supporting">{!callingHours(new Date(), health?.until) ? `trunkcall calls between 10 am and ${(health?.until ?? 19) - 12} pm India time only.` : !s.name.trim() ? 'Add your name above. trunkcall tells every shop who it is calling for.' : !s.code ? 'Enter your calling code in Settings first.' : !reachable.length ? 'trunkcall can ring full Indian phone numbers only, and none of these has one. You can still practise, or call them yourself.' : `Real calls. About ${money(4)} a minute each, before tax. ${health!.callsToday} of ${health!.callCap} used today.`}</Text>
            </VStack>
          ) : (
            <VStack gap={2}>
              <HStack gap={2} wrap="wrap"><Button size="lg" label={`Practise with ${names[0]}`} variant="primary" onClick={() => practise(picked[0]!)} /></HStack>
              <Text type="supporting">Real calls are not open on this site, so no phone rings. In practice you answer as the shop. You can also ring a shop yourself and tell trunkcall what it said, from the menu beside its name.</Text>
            </VStack>
          )}
      </VStack>
    </Card>
  )
}

/** The answer first: a yellow sign with the pick, and the other shops worth knowing about beside it. */
function Verdict({ j, r, choose }: { j: Job; r: ReturnType<typeof recommend>; choose: (sid: string) => void }) {
  const pq = j.questions.find((q) => q.kind === 'money')
  const tq = j.questions.find((q) => q.kind === 'time')
  const { best } = r
  if (!best) return (
    <VStack gap={3}>
      <Heading level={2} type="display-2">No fully confirmed answer yet</Heading>
      <Text as="p" type="large" color="secondary" textWrap="pretty">{r.why || 'trunkcall will not recommend an offer it cannot back up.'}</Text>
    </VStack>
  )
  const price = (s: Shop) => pq && s.answer[pq.id] && show(s.answer[pq.id], 'money', j.currency)
  const faster = r.fastest && r.fastest !== best ? r.fastest : undefined
  const rated = r.rated && r.rated !== best && r.rated.rating! > (best.rating ?? 0) ? r.rated : undefined
  const others = [faster && { s: faster, title: faster === rated ? 'Faster and better rated' : 'Faster', big: String(faster.answer[tq!.id]!.value) }, rated && rated !== faster && { s: rated, title: 'Better rated', big: `${rated.rating} ★` }].filter((x) => !!x)
  return (
    <VStack gap={4}>
      <VStack gap={4} className={others.length ? 'lg:grid lg:grid-cols-3' : ''}>
        <StackItem className="lg:col-span-2">
          <Card padding={8} height="100%" className="bg-accent-bg text-on-accent">
            <VStack gap={6} vAlign="between" height="100%">
              <VStack gap={1}>
                <Text type="large" weight="semibold" color="inherit">{j.chosen ? `You chose ${j.shops.find((s) => s.id === j.chosen)?.name ?? best.name}` : 'Best pick'}</Text>
                <Text as="p" type="display-1" color="inherit" hasTabularNumbers wordBreak="break-word">{price(j.shops.find((s) => s.id === j.chosen) ?? best) ?? 'Yes'}</Text>
              </VStack>
              {!j.chosen && <HStack><Button size="lg" variant={'ink' as 'primary'} label={`Go with ${best.name}`} onClick={() => choose(best.id)} /></HStack>}
            </VStack>
          </Card>
        </StackItem>
        {others.length > 0 && (
          <VStack gap={4}>
            {others.map(({ s, title, big }) => (
              <Card key={title} padding={6} height="100%">
                <VStack gap={4} vAlign="between" height="100%">
                  <VStack gap={0.5}><Text color="secondary">{title}</Text><Text weight="semibold" type="large">{s.name}</Text></VStack>
                  <Text as="p" type="display-2" wordBreak="break-word">{big}</Text>
                  {price(s) && <Text color="secondary" hasTabularNumbers>{price(s)}</Text>}
                </VStack>
              </Card>
            ))}
          </VStack>
        )}
      </VStack>
      <Text as="p" type="large" color="secondary" textWrap="pretty">{r.why}</Text>
      <HStack><ShareSlip job={j} /></HStack>
    </VStack>
  )
}

export function JobView({ j }: { j: Job }) {
  const { jobs, tasks } = useData()
  const [open, setOpen] = useState<{ sid: string; as: 'practice' | 'you' | 'edit' | 'lines' | 'choose' }>()
  const [finding, setFinding] = useState(false)
  const [reading, setReading] = useState(false)
  const shop = j.shops.find((s) => s.id === open?.sid)
  const calling = j.shops.find((s) => s.status === 'calling')
  const queued = j.shops.filter((s) => s.status === 'queued')
  const rows = j.shops.filter((s) => s.picked || s.status !== 'new')
  const tried = rows.some((s) => s.status !== 'new' && s.status !== 'queued' && s.status !== 'calling')
  const started = tried || !!calling || queued.length > 0
  const r = recommend(j)
  const pq = j.questions.find((q) => q.kind === 'money')
  const [past] = similar(jobs, j.what, j.id)
  const pastBest = past && recommend(past).best
  const pastPrice = pastBest && pastBest.answer[past.questions.find((q) => q.kind === 'money')?.id ?? '']
  const close = () => setOpen(undefined)

  const choose = (s: Shop) => {
    editJob(j.id, { chosen: s.id })
    const price = pq && show(s.answer[pq.id], 'money', j.currency)
    note(`Chose ${s.name} for ${j.what}${price ? ` at ${price}` : ''}`)
    if (!j.sample) addTask({ title: `${j.what}: go with ${s.name}${price ? ` at ${price}` : ''}. Get it in writing.`, who: 'me', due: null, from: j.id, shop: s.id })
    close()
  }
  const again = async (s: Shop) => {
    setReading(true)
    await readCall(j, s, s.lines, { at: s.at, seconds: s.seconds }).catch((e) => editShop(j.id, s.id, { note: `The call finished, but I could not read it. ${(e as Error).message}` }))
    setReading(false)
  }
  const title = (s: Shop) => {
    const back = s.status === 'call_later' ? tasks.find((t) => t.again && !t.done && t.from === j.id && t.shop === s.id) : undefined
    return (
            <VStack gap={1}>
              <Text weight="semibold" wordBreak="break-word">{s.name}</Text>
              <HStack gap={2} vAlign="center"><StatusDot variant={j.chosen === s.id ? 'accent' : STATUS[s.status][0]} label={STATUS[s.status][1]} isPulsing={s.status === 'calling'} /><Text type="supporting">{j.chosen === s.id ? 'Your choice' : `${STATUS[s.status][1]}${s.mode === 'practice' && s.at ? ' (practice)' : ''}`}</Text></HStack>
              {s.note && <Text type="supporting" wordBreak="break-word">{s.note}</Text>}
              {back?.due && <Text type="supporting">{`Call again: ${dayName(back.due, today())}${back.at ? `, ${clockTime(back.at)}` : ' (they gave no time)'}`}</Text>}
              {back && isDue(back, today()) && !j.chosen && !queued.length && <HStack><Button size="sm" variant="primary" label="Call again" onClick={() => askAgain(j.id, s.id)} /></HStack>}
            </VStack>
    )
  }
  const menu = (s: Shop) => s.status === 'calling' || s.status === 'queued' ? null : (
            <MoreMenu size="sm" label={`More for ${s.name}`} items={[
              ...(s.lines.length ? [{ label: 'Read the call', onClick: () => setOpen({ sid: s.id, as: 'lines' }) }] : []),
              ...(s.lines.length && s.status === 'failed' ? [{ label: reading ? 'Reading…' : 'Try reading it again', onClick: () => void again(s) }] : []),
              ...(!j.chosen && s.status === 'answered' && s !== r.best ? [{ label: 'Choose this one', onClick: () => setOpen({ sid: s.id, as: 'choose' }) }] : []),
              ...(!j.sample && !j.chosen ? [
                ...(s.status !== 'new' && s.status !== 'refused' ? [{ label: 'Ask again', onClick: () => editShop(j.id, s.id, { status: 'new', picked: true, note: undefined }) }] : []),
                { label: 'Practise this call', onClick: () => setOpen({ sid: s.id, as: 'practice' }) },
                { label: 'I called them myself', onClick: () => setOpen({ sid: s.id, as: 'you' }) },
                { label: 'Correct the answers', onClick: () => setOpen({ sid: s.id, as: 'edit' }) },
              ] : []),
              ...(j.sample && s.status !== 'new' ? [{ label: 'Play it again', onClick: () => editShop(j.id, s.id, { status: 'new', answer: {}, lines: [] }) }] : []),
            ]} />
          )

  if (calling) return <Layout height="fill" content={<LayoutContent padding={0}><Stage job={j} shop={calling} queued={queued} /></LayoutContent>} />
  return (
    <Page title={j.what} sub={[j.sample && 'A sample with made-up shops', j.place, j.budget && `up to ${money(j.budget, j.currency)}`].filter(Boolean).join(' · ') || undefined}
      actions={<MoreMenu label="More" items={[{ label: 'Delete this request', onClick: () => (removeJob(j.id), go('requests')) }]} />}>
      {pastBest && !tried && !calling && <Banner status="info" title={`You asked about this on ${shortDate(past.createdAt)}`} description={`${pastBest.name} was best${pastPrice ? ` at ${show(pastPrice, 'money', past.currency)}` : ''}. Prices may have changed.`} endContent={<Button size="sm" label="See it" onClick={() => go(`requests/${past.id}`)} />} />}

      {!calling && r.answered > 0 && <Verdict j={j} r={r} choose={(sid) => setOpen({ sid, as: 'choose' })} />}

      {!calling && !queued.length && !j.chosen && <GoAhead job={j} practise={(s) => setOpen({ sid: s.id, as: 'practice' })} />}

      {started && (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {rows.map((s) => <Slip key={s.id} shop={s} currency={j.currency} questions={j.questions} best={s === r.best} header={<HStack hAlign="between" vAlign="start" gap={2}>{title(s)}{menu(s)}</HStack>} />)}
        </div>
      )}

      {!j.sample && !j.chosen && !calling && !queued.length && (tried && !finding ? <HStack><Button label="Ask more shops" onClick={() => setFinding(true)} /></HStack> : <Group title={j.shops.length ? 'Choose who to call' : 'Who should trunkcall call?'}><Find job={j} act={(sid, as) => setOpen({ sid, as })} /></Group>)}

      {shop && open?.as === 'edit' && <Edit job={j} shop={shop} close={close} />}
      {shop && (open?.as === 'practice' || open?.as === 'you') && <Practice job={j} shop={shop} mode={open.as} onClose={close} />}
      {shop && open?.as === 'lines' && <Dialog isOpen onOpenChange={close} width={640}><Layout height="auto" header={<DialogHeader title={shop.name} subtitle={shop.seconds ? `${Math.floor(shop.seconds / 60)} min ${shop.seconds % 60} s` : undefined} onOpenChange={close} />} content={<LayoutContent padding={4}><Transcript lines={shop.lines} shop={shop.name} /></LayoutContent>} /></Dialog>}
      {shop && <AlertDialog isOpen={open?.as === 'choose'} onOpenChange={close} title={`Go with ${shop.name}?`} description="trunkcall saves your choice and adds a reminder. It does not book, order or pay." actionLabel="Yes, choose" actionVariant="primary" onAction={() => choose(shop)} />}
    </Page>
  )
}
