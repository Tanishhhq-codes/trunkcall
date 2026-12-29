import { AlertDialog } from '@astryxdesign/core/AlertDialog'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { Heading } from '@astryxdesign/core/Heading'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { List, ListItem } from '@astryxdesign/core/List'
import { MoreMenu } from '@astryxdesign/core/MoreMenu'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Text } from '@astryxdesign/core/Text'
import { TextArea } from '@astryxdesign/core/TextArea'
import { TextInput } from '@astryxdesign/core/TextInput'
import { useEffect, useRef, useState } from 'react'
import { callingHours, dialable, type Lang, type Line } from '../shared/core.ts'
import { callVoice, spokenBy, voiceOf } from '../shared/voices.ts'
import { personalOpening, start, step, type FlowEvent, type State } from '../shared/flow.ts'
import { hear, matches, messageLine, personResult, type Contact, type Message, type MessageStatus, type PersonResult } from '../shared/person.ts'
import { Hear } from './Hear.tsx'
import { useHealth } from './health.ts'
import { callPerson, finishMessage } from './messages.ts'
import { Paper } from './Paper.tsx'
import { SlipRow } from './Slip.tsx'
import { addMessage, current, editMessage, id, note, removeContact, removeMessage, saveContact, setSettings, today, useData } from './store.ts'
import { Transcript } from './Transcript.tsx'
import { go, Group, Nothing, Page, shortDate } from './ui.tsx'
import { hush, post, say } from './voice.ts'

const STATUS: Record<MessageStatus, readonly ['success' | 'warning' | 'error' | 'accent' | 'neutral', string]> = {
  new: ['neutral', 'Not called'], queued: ['neutral', 'Waiting'], calling: ['accent', 'On the call'], answered: ['success', 'Answered'], declined: ['neutral', 'Did not want the message'],
  no_answer: ['warning', 'No answer'], call_later: ['warning', 'Asked to call later'], wrong_number: ['error', 'Wrong number'], refused: ['error', 'Asked not to be called'], failed: ['error', 'Did not go through'],
}
const newMessage = (o: Partial<Message> = {}): Message => ({ id: id(), to: '', kind: 'tell', text: '', answer: 'text', createdAt: new Date().toISOString(), status: 'new', lines: [], ...o })
const about = (c: Contact) => [c.relation, c.phone || 'No number yet'].filter(Boolean).join(' · ')

/** Adds or changes one person. The same three things the call needs: a name, a number and who they are to you. */
function ContactForm({ name: start = '', contact, done, cancel }: { name?: string; contact?: Contact; done: (c: Contact) => void; cancel?: () => void }) {
  const [name, setName] = useState(contact?.name ?? start)
  const [phone, setPhone] = useState(contact?.phone ?? '')
  const [relation, setRelation] = useState(contact?.relation ?? '')
  const save = () => {
    if (!name.trim()) return
    const c: Contact = { id: contact?.id ?? id(), name: name.trim().slice(0, 40), phone: phone.trim().slice(0, 20), relation: relation.trim().slice(0, 30) }
    saveContact(c)
    done(c)
  }
  return (
    <VStack gap={4}>
      <TextInput label="Name" value={name} onChange={setName} onEnter={save} />
      <TextInput label="Phone" type="tel" value={phone} onChange={setPhone} onEnter={save} description="Real calls need an Indian number. You can leave this empty to practise." />
      <TextInput label="Relationship" value={relation} onChange={setRelation} onEnter={save} placeholder="Mother, friend, landlord" />
      <HStack gap={2}><Button label="Save contact" variant="primary" isDisabled={!name.trim()} onClick={save} />{cancel && <Button label="Cancel" variant="ghost" onClick={cancel} />}</HStack>
    </VStack>
  )
}

export function People() {
  const { contacts, messages, settings } = useData()
  const health = useHealth()
  const [editing, setEditing] = useState<Contact | 'new'>()
  const [leaving, setLeaving] = useState<Contact>()
  const write = (c?: Contact) => {
    const m = newMessage(c ? { to: c.name, contact: c.id } : {})
    addMessage(m)
    go(`people/${m.id}`)
  }
  return (
    <Page title="People" sub="Pass on a message or a question to someone you know. Practise the call here first." width={768} actions={contacts.length + messages.length > 0 && <Button label="Add a contact" onClick={() => setEditing('new')} />}>
      {!contacts.length && !messages.length && <Nothing title="Nobody here yet" description="Add someone, or say “Call Mom and tell her I’ll be late” on the home page." actions={<HStack><Button label="Add a contact" variant="primary" onClick={() => setEditing('new')} /></HStack>} />}
      {contacts.length > 0 && <Group title="Contacts" count={contacts.length}>
        <List hasDividers>{contacts.map((c) => <ListItem key={c.id} label={c.name} description={<Text type="supporting">{about(c)}</Text>} endContent={<HStack gap={1}><Button size="sm" label="Write a message" onClick={() => write(c)} /><MoreMenu size="sm" label={`More for ${c.name}`} items={[{ label: 'Change', onClick: () => setEditing(c) }, { label: 'Remove', onClick: () => setLeaving(c) }]} /></HStack>} />)}</List>
        <Text type="supporting" color="secondary">{health?.personal ? 'Kept in this browser. For a real call, a contact is also saved on your own computer’s trunkcall server.' : 'Kept in this browser.'}</Text>
      </Group>}
      {messages.length > 0 && <Group title="Messages" count={messages.length}>
        <List hasDividers>{messages.map((m) => <ListItem key={m.id} label={<Text wordBreak="break-word">{m.text || 'Unfinished message'}</Text>} description={<Text type="supporting">{[contacts.find((c) => c.id === m.contact)?.name ?? m.to, `${STATUS[m.status][1]}${m.mode === 'practice' ? ' (practice)' : ''}`, shortDate(m.createdAt)].filter(Boolean).join(' · ')}</Text>} onClick={() => go(`people/${m.id}`)} />)}</List>
      </Group>}
      {editing && <Dialog isOpen onOpenChange={() => setEditing(undefined)} width={440} purpose="form"><Layout height="auto" header={<DialogHeader title={editing === 'new' ? 'Add a contact' : `Change ${editing.name}`} onOpenChange={() => setEditing(undefined)} />} content={<LayoutContent padding={4}><ContactForm contact={editing === 'new' ? undefined : editing} done={() => setEditing(undefined)} /></LayoutContent>} /></Dialog>}
      <AlertDialog isOpen={!!leaving} onOpenChange={() => setLeaving(undefined)} title={`Remove ${leaving?.name}?`} description="trunkcall will not be able to call them until you add them again." actionLabel="Remove" onAction={() => {
        if (leaving) removeContact(leaving.id)
        if (leaving && health?.personal && settings.code) void post('contacts', { code: settings.code, remove: leaving.id }).catch(() => {})
        setLeaving(undefined)
      }} />
    </Page>
  )
}

/** You answer as the person. The replies come from the same state machine whose every state is tested, so no AI and no phone is involved. */
function PracticeMessage({ m, contact, close }: { m: Message; contact: Contact; close: () => void }) {
  const { name, lang, voice, speaker } = useData().settings
  const who = voiceOf(speaker)
  const message = messageLine(name.trim(), m.kind, m.text, lang)
  const flow = useRef<State>(undefined)
  const [lines, setLines] = useState<Line[]>([])
  const [reply, setReply] = useState('')
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const began = useRef(false)
  const speak = (text: string) => void say(text, voice, lang).catch(() => {})
  const send = (...types: Exclude<FlowEvent['type'], 'write' | 'edit' | 'contacts' | 'reviewed' | 'time'>[]) => types.flatMap((type) => {
    const { state, effects } = step(flow.current!, { type, call: 'practice' })
    flow.current = state
    return effects.flatMap((e) => (e.type === 'say' ? [e.text] : []))
  })
  useEffect(() => {
    if (began.current) return
    began.current = true
    note(`Approved a practice call to ${contact.name}`)
    // Nothing is dialled here, so a stand-in number and midday keep practice open at any hour, in any country.
    const phone = '+919800000001'
    flow.current = step(start({ contacts: [{ id: contact.id, phone }], cap: 1, now: Date.parse('2026-01-01T06:30:00Z') }), { type: 'write', call: 'practice', draft: { kind: 'person', phone, contact: contact.id, name: name.trim(), lang, message, her: who.her } }).state
    const said = send('propose', 'approve', 'dial', 'connected')
    setLines(said.map((text) => ({ who: 'rova', text })))
    said.forEach(speak)
  }, [])
  const answer = async (text: string) => {
    if (!text.trim() || busy || over) return
    hush()
    const kind = hear(text)
    const said = kind === 'who' ? [`${lang === 'en' ? `I am an AI assistant, calling for ${name.trim()}.` : `Main ek AI assistant hoon, ${name.trim()} ki taraf se.`}`] : kind === 'hold' ? [lang === 'en' ? 'Sure, take your time.' : 'Ji, aaram se.'] : send(kind)
    const all: Line[] = [...lines, { who: 'shop', text: text.trim() }, ...said.map((x): Line => ({ who: 'rova', text: x === message ? x : spokenBy(who, x) }))]
    setLines(all)
    setReply('')
    if (said.length) speak(all.slice(-said.length).map((l) => l.text).join(' '))
    const c = flow.current!.calls.practice!
    if (c.phase !== 'closing' && c.phase !== 'ended') return
    setOver(true)
    let result: PersonResult = personResult(all, message), problem: string | undefined
    if (m.kind === 'ask' && result.outcome === 'answered' && result.delivered) {
      setBusy(true)
      const q = { id: 'reply', label: 'Reply', kind: m.answer, hi: m.text, en: m.text }
      result = await post<PersonResult>('read', { kind: 'person', message, questions: [q], lines: all, today: today(), what: 'a personal message' }).catch((e) => ((problem = (e as Error).message), result))
      setBusy(false)
    }
    finishMessage(m, all, result, { mode: 'practice', at: new Date().toISOString(), note: problem })
  }
  const shut = () => (hush(), close())
  return (
    <Dialog isOpen onOpenChange={shut} width={640} purpose="form">
      <Layout height="fill" header={<DialogHeader title={contact.name} subtitle={over ? 'Call ended' : `Practice call. No phone rings. You answer as ${contact.name}.`} onOpenChange={shut} />}
        content={<LayoutContent padding={4}><Transcript lines={lines} shop={contact.name} /></LayoutContent>}
        footer={<LayoutFooter>{over ? <HStack hAlign="end"><Button label="See their reply" variant="primary" isLoading={busy} onClick={shut} /></HStack> : (
          <VStack gap={3}>
            <HStack gap={2} wrap="wrap">{(lang === 'en' ? ['Yes, go ahead', 'Who is this?', 'No, not now', 'Stop calling me'] : ['Haan, boliye', 'Kaun bol raha hai?', 'Nahi, abhi nahi', 'Dobara call mat karna']).map((t) => <Button key={t} size="sm" label={t} onClick={() => void answer(t)} />)}</HStack>
            <HStack gap={2} vAlign="end"><StackItem size="fill"><TextInput label={`What ${contact.name} said`} value={reply} onChange={setReply} onEnter={() => void answer(reply)} placeholder="Answer in your own words" /></StackItem><Button label="Reply" variant="primary" isDisabled={!reply.trim()} onClick={() => void answer(reply)} /></HStack>
          </VStack>
        )}</LayoutFooter>} />
    </Dialog>
  )
}

/** What they said, in their words first. */
function Report({ m, contact }: { m: Message; contact?: Contact }) {
  const r = m.result
  const name = contact?.name ?? m.to
  if (!r) return null
  return (
    <Paper>
      <HStack gap={2} vAlign="center"><StatusDot variant={STATUS[m.status][0]} label={STATUS[m.status][1]} /><Text weight="bold">{`${name}: ${STATUS[m.status][1].toLowerCase()}${m.mode === 'practice' ? ' (practice)' : ''}`}</Text></HStack>
      {m.kind === 'ask' && r.outcome === 'answered' && <SlipRow label="Answer" value={r.reply?.by === 'shop' ? String(r.reply.value) : 'Unclear'} words={r.reply?.quote ? `“${r.reply.quote}”` : undefined} sure={r.reply?.by === 'shop' ? true : undefined} />}
      <VStack gap={1}>
        <Text type="supporting" color="secondary">{r.words.length ? 'Their exact words' : 'They said nothing after the message.'}</Text>
        {r.words.map((w, i) => <Text key={i} as="p" type="large" wordBreak="break-word">{`“${w}”`}</Text>)}
      </VStack>
      {r.asks.length > 0 && <Text as="p">{`${r.asks.length === 1 ? 'Their question is' : 'Their questions are'} in your follow-ups. trunkcall said you would get back to them.`}</Text>}
      {r.partly && <Text as="p">{`They talked over it, so only part was said: “${r.partly.said}”. Not said: “${r.partly.unsaid}”.`}</Text>}
      {!r.delivered && !r.partly && r.outcome === 'answered' && <Text as="p">trunkcall could not confirm that your exact words were spoken on this call. Read the call to check.</Text>}
      {r.outcome === 'refused' && <Text as="p">{m.mode === 'practice' ? 'On a real call, this number would never be rung again.' : 'trunkcall will not ring this number again.'}</Text>}
    </Paper>
  )
}

export function MessageView({ m }: { m: Message }) {
  const { contacts, settings: s } = useData()
  const health = useHealth()
  const [practising, setPractising] = useState(false)
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const contact = contacts.find((c) => c.id === m.contact)
  const found = m.to ? matches(contacts, m.to) : contacts
  const calling = m.status === 'calling'
  const pick = (c: Contact) => editMessage(m.id, { contact: c.id, to: c.name })
  // One clear match is filled in. You still see who it is, and nothing is dialled until you approve.
  useEffect(() => { if (!m.contact && m.to && found.length === 1) pick(found[0]!) }, [])
  const ready = !!contact && !!m.text.trim() && !!s.name.trim()
  const real = !!health?.personal
  const approve = async () => {
    setBusy(true)
    setError('')
    await callPerson(m).catch((e) => setError((e as Error).message))
    setBusy(false)
  }
  const saveForCalls = async () => {
    setError('')
    await post('contacts', { code: s.code, save: contact }).catch((e) => setError((e as Error).message))
  }
  return (
    <Page title={contact ? `Call ${contact.name}` : m.to ? `Call ${m.to}` : 'New message'} width={768} actions={<MoreMenu label="More" items={[...(m.lines.length ? [{ label: 'Read the call', onClick: () => setReading(true) }] : []), { label: 'Delete this message', onClick: () => (removeMessage(m.id), go('people')) }]} />}>
      {m.result && <Report m={m} contact={contact} />}
      {m.note && <Banner status="warning" title={m.note} />}
      {calling ? <HStack gap={2} vAlign="center"><StatusDot variant="accent" label="On the call" isPulsing /><Text type="large">{`On the phone to ${contact?.name}. Their reply appears about a minute after the call ends.`}</Text></HStack> : !contact ? (
        <VStack gap={6}>
          {found.length > 1 && (
            <Group title={m.to ? `Which ${m.to}?` : 'Who is it for?'}>
              <List hasDividers>{found.map((c) => <ListItem key={c.id} label={c.name} description={<Text type="supporting">{about(c)}</Text>} onClick={() => pick(c)} />)}</List>
            </Group>
          )}
          <Group title={found.length > 1 ? 'Someone else' : m.to ? `Who is ${m.to}?` : 'Who is it for?'}>
            {!!m.to && found.length < 2 && <Text as="p" color="secondary">{`trunkcall does not know ${m.to} and will not guess a number. Add them once and it remembers.`}</Text>}
            <ContactForm name={found.length > 1 ? '' : m.to} done={pick} />
          </Group>
        </VStack>
      ) : (
        <div>
          <VStack gap={6}>
            <HStack hAlign="between" vAlign="start" gap={3}>
              <VStack gap={1}><Heading level={2}>{contact.name}</Heading><Text type="supporting">{about(contact)}</Text></VStack>
              <Button size="sm" variant="ghost" label="Someone else" onClick={() => editMessage(m.id, { contact: undefined, to: '' })} />
            </HStack>
            <SegmentedControl label="What to do" value={m.kind} onChange={(v) => editMessage(m.id, { kind: v as Message['kind'] })}><SegmentedControlItem value="tell" label="Tell them" /><SegmentedControlItem value="ask" label="Ask them" /></SegmentedControl>
            <TextArea label="Your exact words" rows={2} htmlMaxLength={240} value={m.text} onChange={(text) => editMessage(m.id, { text })} placeholder={m.kind === 'ask' ? 'Are you coming tomorrow?' : 'I’ll be late tonight.'} />
            {m.kind === 'ask' && <SegmentedControl label="Kind of answer" value={m.answer} onChange={(v) => editMessage(m.id, { answer: v as Message['answer'] })}><SegmentedControlItem value="yesno" label="Yes or no" /><SegmentedControlItem value="text" label="Anything else" /></SegmentedControl>}
            <HStack gap={4} vAlign="end" wrap="wrap">
              <StackItem size="fill" className="min-w-40"><TextInput label="Calling on behalf of" value={s.name} onChange={(v) => setSettings({ name: v.slice(0, 40) })} placeholder="Your name" /></StackItem>
              <SegmentedControl label="Language to start in" value={s.lang} onChange={(v) => setSettings({ lang: v as Lang })}><SegmentedControlItem value="hinglish" label="Hinglish" /><SegmentedControlItem value="en" label="English" /></SegmentedControl>
            </HStack>
            {ready ? (
              <VStack gap={3} className="p-quote">
                <VStack gap={1}><Text type="label">It starts with</Text><Text as="p" weight="semibold" textWrap="pretty">{`“${spokenBy(health?.personal ? callVoice(s.speaker, health.voices?.person) : voiceOf(s.speaker), personalOpening(s.name, s.lang))}”`}</Text><Hear src={`/voice/meet-${(health?.personal ? callVoice(s.speaker, health.voices?.person) : voiceOf(s.speaker)).id}.mp3`} label={`Hear ${(health?.personal ? callVoice(s.speaker, health.voices?.person) : voiceOf(s.speaker)).name}`} /></VStack>
                <VStack gap={1}><Text type="label">Only if they say yes</Text><Text as="p" weight="semibold" color="accent" wordBreak="break-word">{messageLine(s.name.trim(), m.kind, m.text, s.lang)}</Text></VStack>
              </VStack>
            ) : <Text type="supporting">{!m.text.trim() ? 'Write the message first.' : 'Add your name. The call has to say who it is from.'}</Text>}
            {error && <Banner status="warning" title={error} endContent={/contacts you saved/.test(error) ? <Button size="sm" label="Save for real calls" onClick={() => void saveForCalls()} /> : undefined} />}
            <HStack gap={2} wrap="wrap">
              {real && <Button size="lg" variant="primary" label="Approve this call" isLoading={busy} isDisabled={!ready || !dialable(contact.phone) || !callingHours(new Date(), health?.until) || !s.code || m.status === 'refused'} onClick={() => void approve()} />}
              <Button size="lg" variant={real ? 'ghost' : 'primary'} label="Practise this call" isDisabled={!ready} onClick={() => setPractising(true)} />
              {!real && health?.public?.people && <Button size="lg" label="Ring them for real on Try it" onClick={() => go('try')} />}
            </HStack>
            <Text type="supporting">{!real ? health?.public?.people ? 'In practice, you answer as them and no phone rings.' : 'You answer as them, and no phone rings. Real calls to people are closed right now.' : !callingHours(new Date(), health?.until) ? `trunkcall calls between 10 am and ${(health?.until ?? 19) - 12} pm India time only.` : !s.code ? 'Enter your calling code in Settings first.' : !dialable(contact.phone) ? 'This contact needs a full Indian phone number.' : 'A real call. It says these words and nothing else on your behalf.'}</Text>
          </VStack>
        </div>
      )}
      {practising && contact && <PracticeMessage m={current().messages.find((x) => x.id === m.id) ?? m} contact={contact} close={() => setPractising(false)} />}
      {reading && <Dialog isOpen onOpenChange={() => setReading(false)} width={640}><Layout height="auto" header={<DialogHeader title={contact?.name ?? m.to} onOpenChange={() => setReading(false)} />} content={<LayoutContent padding={4}><Transcript lines={m.lines} shop={contact?.name ?? m.to} /></LayoutContent>} /></Dialog>}
    </Page>
  )
}
