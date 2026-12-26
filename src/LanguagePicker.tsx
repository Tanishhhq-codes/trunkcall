import { TONGUES } from '../shared/tongues.ts'
import { setSettings, useData } from './store.ts'

const ALL = [{ id: 'hinglish', name: 'Hindi and Hinglish', own: 'हिन्दी' }, { id: 'en', name: 'English', own: 'English' }, ...TONGUES.map((t) => ({ id: t.code, name: t.name, own: t.own }))]
export const languageName = (s: { lang: string; tongue: string }) => ALL.find((l) => l.id === (s.tongue || s.lang))!.name
/** What a call is spoken in. The same list is inside the phone and in Settings. */
export function LanguagePicker() {
  const { lang, tongue } = useData().settings, now = tongue || lang
  const pick = (id: string) => setSettings(id === 'hinglish' || id === 'en' ? { lang: id, tongue: '' } : { tongue: id })
  return (
    <fieldset className="tc-voices tc-langs">
      <legend className="sr-only">Language</legend>
      {ALL.map((l) => <div key={l.id} className="tc-voice"><label><input type="radio" name="language" checked={now === l.id} onChange={() => pick(l.id)} /><span><strong>{l.name}</strong>{l.own !== l.name && <small>{l.own}</small>}</span></label></div>)}
    </fieldset>
  )
}
