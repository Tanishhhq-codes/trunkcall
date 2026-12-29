import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { Collapsible } from '@astryxdesign/core/Collapsible'
import { Heading } from '@astryxdesign/core/Heading'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { useMemo, useEffect, useState } from 'react'
import { encode } from 'uqr'
import { callingHours, openingLine, recommend, TRY_UNTIL, type Lang } from '../shared/core.ts'
import { asJob, SEATS, type Party, type Seat, type SeatStatus } from '../shared/party.ts'
import { useHealth } from './health.ts'
import { OpenBadge } from './OpenBadge.tsx'
import { Phone } from './Phone.tsx'
import { SiteFooter } from './Footer.tsx'
import { Bloom } from './scenes/Bloom.tsx'
import { Rise } from './reveal.tsx'
import { VoicePicker } from './VoicePicker.tsx'
import { Slip } from './Slip.tsx'
import { setSettings, today, useData } from './store.ts'
import { Switchboard, type Socket } from './Switchboard.tsx'
import { Transcript } from './Transcript.tsx'
import { go, Page } from './ui.tsx'
import { post } from './voice.ts'

/** Your place on a line, kept in this browser so a reload does not lose it. */
interface Mine { seat: string; key: string }
const slot = (room: string) => `trunkcall.seat.${room}`
const recall = (room: string): Mine | undefined => { try { return JSON.parse(localStorage.getItem(slot(room)) ?? 'null') ?? undefined } catch { return undefined } }
const keep = (room: string, m?: Mine) => { try { m ? localStorage.setItem(slot(room), JSON.stringify(m)) : localStorage.removeItem(slot(room)) } catch {} }

const SAYS: Record<SeatStatus, string> = { new: 'Ready', calling: 'Calling', answered: 'Answered', call_later: 'Call later', wrong_number: 'Wrong number', refused: 'Said no', no_answer: 'No answer', failed: 'Not read' }
const LAMP: Record<SeatStatus, Socket['state']> = { new: 'idle', calling: 'ringing', answered: 'done', call_later: 'done', wrong_number: 'missed', refused: 'missed', no_answer: 'missed', failed: 'missed' }
const over = (s: SeatStatus) => s === 'answered' || s === 'call_later'

/** Runs one action at a time and holds what went wrong. */
function useAct() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const act = async (run: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    setError('')
    await run().catch((e) => setError((e as Error).message))
    setBusy(false)
  }
  return { busy, error, act }
}
const Wrong = ({ text }: { text: string }) => (text ? <Banner role="alert" status="error" title={text} /> : null)
const HOURS = 'trunkcall rings phones between 10 am and 10 pm India time.'
const openNow = () => callingHours(new Date(), TRY_UNTIL)

/** Open a line, so that trunkcall rings real phones. Only where the server allows it. */
function RealLine() {
  const { settings } = useData()
  const [text, setText] = useState('')
  const { busy, error, act } = useAct()
  const start = () => act(async () => go(`try/${(await post<{ id: string }>('try/open', { host: settings.name, text, lang: settings.lang, today: today() })).id}`))
  return (
    <section aria-labelledby="real-t" className="h-grid tc-real">
      <div>
        <h2 id="real-t" className="tc-h2">Now let it ring your real phone.</h2>
        <p>Same game, on an actual call. Friends can join as rival shops, and trunkcall compares you all.</p>
      </div>
      <VStack gap={5}>
        <TextInput label="What should trunkcall ask about?" value={text} onChange={(v) => setText(v.slice(0, 300))} placeholder="1TB SSD: price, stock and warranty" description="Leave it empty for the SSD, or type anything a shop could answer." />
        <TextInput label="Your name" value={settings.name} onChange={(v) => setSettings({ name: v.slice(0, 30) })} onEnter={start} autoComplete="given-name" description="The call says it is for you." />
        <SegmentedControl label="Language to start in" value={settings.lang} onChange={(v) => setSettings({ lang: v as Lang })}>
          <SegmentedControlItem value="hinglish" label="Hinglish" /><SegmentedControlItem value="en" label="English" />
        </SegmentedControl>
        <Wrong text={error} />
        <HStack><Button size="lg" variant="primary" label="Open a line" isLoading={busy} isDisabled={!settings.name.trim()} onClick={start} /></HStack>
        {!openNow() && <Text color="secondary">{`${HOURS} You can open a line now, then join and ring once calling starts.`}</Text>}
      </VStack>
    </section>
  )
}

export function TryStart() {
  const h = useHealth()
  return (
    <div className="t-try">
      <Bloom />
      <section className="tc-try" aria-labelledby="try-t">
        <div className="h-grid tc-try-in">
          <div className="tc-try-say">
            <OpenBadge />
            <Rise as="h1" id="try-t" className="h-t7" lines={['It calls.', 'You’re the shop.']} />
            <p>Tell the phone what to ask about. It rings, you pick up, and you just talk. It hears when you stop.</p>
            <p>Say a price, then change it. Ask if it’s a robot. Tell it to hold on.</p>
            <p className="tc-fine">Or ask it for a shop near you, or someone you know. Nothing rings until you say yes.</p>
          </div>
          <div className="t-phone"><div data-bloom="1,0.05,0" /><Phone /></div>
        </div>
      </section>
      <section className="t-voices h-grid" aria-labelledby="voices-t">
        <div><Rise id="voices-t" className="h-t6" lines={['Pick who', 'calls you.']} /><p>Six voices by Sarvam’s Bulbul. Press play to hear one, and choose it for your practice calls.</p></div>
        <VoicePicker />
      </section>
      {h?.try && h.try !== 'off' && <RealLine />}
      <SiteFooter />
    </div>
  )
}

/** What will be said and what happens to it, then a number and a yes. */
function Join({ p, codes, joined }: { p: Party; codes: boolean; joined: (m: Mine) => void }) {
  const [shop, setShop] = useState('')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [agree, setAgree] = useState(false)
  const [sent, setSent] = useState(false)
  const { busy, error, act } = useAct()
  const ready = !!shop.trim() && phone.replace(/\D/g, '').length >= 10 && agree
  const send = () => act(async () => { await post('try/code', { room: p.id, phone }); setSent(true) })
  const enter = () => act(async () => joined(await post<Mine>('try/join', { room: p.id, shop, phone, code, agree })))
  const next = () => { if (ready) void (codes && !sent ? send() : enter()) }
  return (
    <VStack gap={5}>
      <VStack gap={1}><Heading level={2}>Join as a shop</Heading><Text as="p" color="secondary" textWrap="pretty">{`Invent a shop and a price for ${p.what}. An AI will ring you on behalf of ${p.host}.`}</Text></VStack>
      <VStack gap={2} className="p-quote">
        <Text as="p">{`“${openingLine(p, p.lang, p.host, shop.trim() || 'your shop')}”`}</Text>
        <Text as="p" color="secondary">{`Then it asks about: ${p.questions.map((q) => q.label.toLowerCase()).join(', ')}.`}</Text>
      </VStack>
      <TextInput label="Shop name" value={shop} onChange={(v) => setShop(v.slice(0, 30))} placeholder="Sharma Electronics" isDisabled={sent} />
      <TextInput label="Your mobile number" type="tel" value={phone} onChange={(v) => setPhone(v.slice(0, 18))} onEnter={next} autoComplete="tel" placeholder="98765 43210" description="Indian numbers only. Others on this line never see it." isDisabled={sent} />
      <CheckboxInput label="Yes, ring me once and write down what I say" description="Anyone with this link can read my words for a day. Sarvam, which places the call, keeps its own copy." value={agree} onChange={setAgree} />
      {sent && <TextInput label="Code from the text message" value={code} onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 10))} onEnter={next} autoComplete="one-time-code" inputMode="numeric" />}
      <Wrong text={error} />
      <HStack gap={2} wrap="wrap">
        <Button size="lg" variant="primary" label={codes && !sent ? 'Text me a code' : 'Join the line'} isLoading={busy} isDisabled={!ready || (sent && code.length < 4)} onClick={next} />
        {sent && <Button size="lg" variant="ghost" label="Change number" onClick={() => (setSent(false), setCode(''))} />}
      </HStack>
    </VStack>
  )
}

/** Your own call: one button to ring, then what to do while it rings. */
function MyCall({ p, me, mine, refresh, left }: { p: Party; me: Seat; mine: Mine; refresh: () => void; left: () => void }) {
  const { busy, error, act } = useAct()
  const again = me.status === 'no_answer' || me.status === 'failed'
  const open = openNow()
  const TEXT: Partial<Record<SeatStatus, [string, string]>> = {
    new: ['Keep your phone in your hand', `Answer as ${me.shop}. Say a price, haggle, change your mind. Try to confuse it.`],
    calling: ['Your phone is ringing', 'Pick up and play the shopkeeper. What you said appears here about a minute after you hang up.'],
    answered: ['That was you', 'Tap an answer on your slip to see the exact words behind it.'],
    call_later: ['You asked for a call later', 'With a real shop, this would become a follow-up.'],
    refused: ['Understood', 'You asked not to be called. trunkcall will not ring this number again, and nobody here can see what you said.'],
    wrong_number: ['You said it was the wrong number', 'trunkcall apologised and stopped there.'],
    no_answer: ['You did not pick up', 'It may have shown as an unknown number.'], failed: ['That call did not work', me.note ?? 'Nothing was recorded.'],
  }
  const [title, body] = TEXT[me.status]!
  return (
    <VStack gap={4}>
      <VStack gap={1} role="status"><Heading level={2}>{title}</Heading><Text as="p" color="secondary" textWrap="pretty">{body}</Text></VStack>
      <Wrong text={error} />
      {(me.status === 'new' || again) && !open && <Text>{HOURS}</Text>}
      {me.status !== 'calling' && (
        <HStack gap={2} wrap="wrap">
          {(me.status === 'new' || again) && <Button size="lg" variant="primary" label={again ? 'Ring me again' : 'Ring my phone'} isLoading={busy} isDisabled={!open} onClick={() => act(async () => { await post('try/ring', { room: p.id, ...mine }); refresh() })} />}
          <Button size="lg" variant="ghost" label={me.status === 'new' ? 'Leave the line' : 'Remove my answers'} onClick={() => act(async () => { await post('try/leave', { room: p.id, ...mine }); left() })} />
        </HStack>
      )}
    </VStack>
  )
}

/** Dark squares on paper, so any phone camera can read it. */
function QR({ text }: { text: string }) {
  const { size, d } = useMemo(() => {
    const q = encode(text, { border: 2 })
    return { size: q.size, d: q.data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join('') }
  }, [text])
  return <svg className="tc-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code that opens this line" shapeRendering="crispEdges"><path d={d} /></svg>
}
function Invite({ free }: { free: number }) {
  const [copied, setCopied] = useState(false)
  const link = location.href
  const local = /^(localhost|127\.|\[::1\])/.test(location.host)
  return (
    <HStack gap={5} vAlign="center" wrap="wrap">
      <QR text={link} />
      <VStack gap={3} className="min-w-56 flex-1">
        <VStack gap={1}><Heading level={2}>Add a rival shop</Heading><Text as="p" color="secondary" textWrap="pretty">{`${free} ${free === 1 ? 'place is' : 'places are'} left. Each friend opens this link, checks their own number and agrees before anything rings.`}</Text></VStack>
        <HStack><Button label={copied ? 'Link copied' : 'Copy the link'} onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {})} /></HStack>
        {local && <Text type="supporting" color="secondary">This address works only on this computer. Host trunkcall to invite people.</Text>}
      </VStack>
    </HStack>
  )
}

export function TryLine({ id }: { id: string }) {
  const h = useHealth()
  const [p, setP] = useState<Party>()
  const [gone, setGone] = useState('')
  const [mine, setMine] = useState(() => recall(id))
  const [turn, setTurn] = useState(0)
  const refresh = () => setTurn((n) => n + 1)
  useEffect(() => {
    let stop = false, timer: ReturnType<typeof setTimeout> | undefined
    const next = async () => {
      if (document.hidden && turn === 0 && p) return void (timer = setTimeout(next, 5000))
      const got = await post<Party>('try/look', { room: id }).then((x) => (setP(x), x), (e) => { if (/closed/.test((e as Error).message)) { setGone((e as Error).message); stop = true } })
      if (!stop) timer = setTimeout(next, got?.seats.some((s) => s.status === 'calling') ? 5000 : 8000)
    }
    void next()
    return () => { stop = true; clearTimeout(timer) }
  }, [id, turn])
  if (gone) return <Page title="This line has closed" sub={gone} width={640}><HStack><Button size="lg" variant="primary" label="Start a new line" onClick={() => go('try')} /></HStack></Page>
  if (!p) return <Page title="Connecting…" width={640}><Text color="secondary">Finding this line.</Text></Page>
  const me = mine && p.seats.find((s) => s.id === mine.seat)
  const job = asJob(p), best = recommend(job).best, why = recommend(job).why
  const calling = p.seats.filter((s) => s.status === 'calling')
  const heard = job.shops.filter((s) => over(s.status as SeatStatus))
  const sockets: Socket[] = Array.from({ length: SEATS }, (_, i) => {
    const s = p.seats.find((x) => x.id === String(i))
    return s ? { id: s.id, name: s === me ? `${s.shop} (you)` : s.shop, state: LAMP[s.status], note: SAYS[s.status], best: s.id === best?.id } : { id: String(i), name: 'Open', state: 'idle', note: 'Free' }
  })
  const leave = () => { keep(id); setMine(undefined); refresh() }
  const board = <Switchboard sockets={sockets} active={calling.map((s) => s.id)} />
  // Someone who was just invited needs the form first. Once they are on the line, the board is the show.
  return (
    <Page title={p.what} sub={`${p.host} is asking. ${calling.length ? `${calling.length} ${calling.length === 1 ? 'phone is' : 'phones are'} ringing or on the call.` : heard.length ? `${heard.length} ${heard.length === 1 ? 'shop has' : 'shops have'} answered.` : 'Nobody has been called yet.'}`} width={960}>
      {me && board}
      {heard.length > 0 && (
        <VStack gap={4}>
          {why && <Text as="p" type="large" role="status">{why}</Text>}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {heard.map((s) => (
              <VStack key={s.id} gap={2}>
                <Slip shop={s} questions={p.questions} best={s === best} currency="INR" header={<VStack gap={0.5}><Heading level={3}>{s.name}</Heading><Text type="supporting" color="secondary">{`${s === best ? 'Best pick' : SAYS[s.status as SeatStatus]} · ${s.seconds ?? 0} seconds on the phone`}</Text></VStack>} />
                {s.lines.length > 0 && <Collapsible defaultIsOpen={false} trigger={<Text weight="semibold">The whole call</Text>}><Transcript lines={s.lines} shop={s.name} /></Collapsible>}
              </VStack>
            ))}
          </div>
        </VStack>
      )}
      <div className="grid items-start gap-10 md:grid-cols-2">
        {me && mine ? <MyCall key={me.status} p={p} me={me} mine={mine} refresh={refresh} left={leave} />
          : p.seats.length < SEATS ? <Join p={p} codes={h?.try !== 'listed'} joined={(m) => { keep(id, m); setMine(m); refresh() }} />
          : <VStack gap={1}><Heading level={2}>This line is full</Heading><Text as="p" color="secondary">You can watch the answers arrive, or start a line of your own.</Text></VStack>}
        {p.seats.length < SEATS && <Invite free={SEATS - p.seats.length} />}
      </div>
      {!me && board}
    </Page>
  )
}
