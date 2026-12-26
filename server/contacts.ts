/** People you saved for personal calls. They stay in a file on your own computer that git ignores, and never on a public host. */
import type { Contact } from '../shared/person.ts'
import { dialable } from '../shared/core.ts'
import { UserError } from './error.ts'
import { get, set } from './store.ts'

const YEARS = 3650 * 86_400
const here = () => { if (process.env.VERCEL) throw new UserError('Personal calls work only when you run trunkcall on your own computer. Your contacts are never kept on this site.', 403) }
export async function contacts(): Promise<Contact[]> {
  here()
  return (await get<Contact[]>('contacts')) ?? []
}
export async function saveContact(raw: any): Promise<Contact[]> {
  const phone = dialable(String(raw?.phone ?? '')), name = String(raw?.name ?? '').trim().slice(0, 40)
  if (!name) throw new UserError('Give this contact a name.')
  if (!phone) throw new UserError('Real calls need a full Indian phone number.')
  const c: Contact = { id: String(raw?.id ?? '').slice(0, 20), name, phone, relation: String(raw?.relation ?? '').trim().slice(0, 30) }
  if (!c.id) throw new UserError('That contact is damaged. Add it again.')
  const all = [...(await contacts()).filter((x) => x.id !== c.id), c].slice(-100)
  await set('contacts', all, YEARS)
  return all
}
export async function removeContact(id: string) {
  const all = (await contacts()).filter((x) => x.id !== id)
  await set('contacts', all, YEARS)
  return all
}
