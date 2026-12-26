import { Selector } from '@astryxdesign/core/Selector'
import { HStack, VStack } from '@astryxdesign/core/Stack'
import { StatusDot } from '@astryxdesign/core/StatusDot'
import { Switch } from '@astryxdesign/core/Switch'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { useToast } from '@astryxdesign/core/Toast'
import { useState } from 'react'
import { post } from './voice.ts'
import type { Lang, Settings as S } from '../shared/core.ts'
import { CURRENCIES, currencyName } from '../shared/money.ts'
import { callVoice, voiceOf } from '../shared/voices.ts'
import { LanguagePicker } from './LanguagePicker.tsx'
import { VoicePicker } from './VoicePicker.tsx'
import { useHealth } from './health.ts'
import { setSettings, useData } from './store.ts'
import { Group, Page } from './ui.tsx'

const State = ({ ok, children }: { ok: boolean; children: string }) => <HStack gap={2} vAlign="center"><StatusDot variant={ok ? 'success' : 'neutral'} label={ok ? 'On' : 'Off'} /><Text>{children}</Text></HStack>

export function Settings() {
  const { settings: s } = useData()
  const h = useHealth()
  const toast = useToast()
  const [isOpen, setIsOpen] = useState<boolean>()
  const notify = async (on: boolean) => {
    if (on && (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')) return toast({ body: 'The browser is blocking notifications. Allow them in its site settings.', type: 'error' })
    setSettings({ notify: on })
  }
  return (
    <Page title="Settings" width={640}>
      <Group title="Calls">
        <VStack gap={4}>
          <TextInput label="Calling on behalf of" value={s.name} onChange={(v) => setSettings({ name: v.slice(0, 40) })} placeholder="Your name" />
          <Selector label="Real calls start in" value={s.lang} onChange={(v) => setSettings({ lang: v as Lang })} options={[{ value: 'hinglish', label: 'Hinglish' }, { value: 'en', label: 'English' }]} />
          <Selector label="Currency" value={s.currency} onChange={(v) => setSettings({ currency: v })} options={CURRENCIES.map((c) => ({ value: c, label: `${currencyName(c)} (${c})` }))} />
          <Selector label="Voice in practice calls" value={s.voice} onChange={(v) => setSettings({ voice: v as S['voice'] })} options={[{ value: 'sarvam', label: 'Natural (Sarvam Bulbul)' }, { value: 'device', label: 'This device (robotic, free)' }, { value: 'off', label: 'Text only' }]} />
          <VStack gap={1}><Text type="label">Language of practice calls</Text><LanguagePicker /></VStack>
          <VStack gap={1}><Text type="label">Who it sounds like</Text><VoicePicker />{h?.calls && !h.voices?.shop.includes(s.speaker) && <Text type="supporting" color="secondary">{`${voiceOf(s.speaker).name} is in practice calls only. Real calls use ${callVoice(s.speaker, h.voices?.shop).name}.`}</Text>}</VStack>
          <Switch label="Keep transcripts" description="When off, only the answers and the words that prove them are kept." value={s.keepTranscripts} onChange={(v) => setSettings({ keepTranscripts: v })} />
          <Switch label="Remind me of follow-ups" description="Works while trunkcall is open in a tab." value={s.notify} onChange={(v) => void notify(v)} />
        </VStack>
      </Group>
      <Group title="Connected">
        {h ? (
          <VStack gap={3}>
            <State ok={h.live}>{h.live ? `Sarvam AI. About ₹${h.spentToday.toFixed(2)} of today’s ₹${h.cap} limit used.` : 'Sarvam AI is off. No key is set.'}</State>
            <State ok>{h.places === 'google' ? 'Shop search uses Google Places.' : h.places === 'tomtom' ? 'Shop search uses TomTom.' : 'Shop search uses OpenStreetMap. Add a TomTom key (free) or a Google key for more phone numbers.'}</State>
            <State ok={h.calls}>{h.calls ? `Real calls are on. ${h.callsToday} of ${h.callCap} used today.` : `Real calls are off. ${h.callsMissing ? `${h.callsMissing} Voice Agents setting${h.callsMissing === 1 ? ' is' : 's are'} missing; see AGENT_PROMPT.md.` : 'They need a rented Sarvam number.'} Practice calls still work.`}</State>
            {h.calls && <TextInput label="Calling code" type="password" value={s.code} onChange={(v) => setSettings({ code: v })} description="Set by whoever runs this server, so nobody else can place calls." />}
            {h.calls && <Switch label="Public calling" description="On: any visitor can place a few calls a day. Off: only you, with the code." value={isOpen ?? !!h.public?.open} onChange={(v) => void post<{ open: boolean }>('public/switch', { code: s.code, open: v }).then((x) => setIsOpen(x.open), (e) => toast({ body: (e as Error).message, type: 'error' }))} />}
          </VStack>
        ) : <Text color="secondary">Checking…</Text>}
      </Group>
    </Page>
  )
}
