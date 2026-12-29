/** The requests offered as examples on the site. */
export const IDEAS = ['1TB SSD under ₹6,000 in Jaipur', 'Kal dentist ka appointment', 'Call Mom, I’ll be late']
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim()
const KNOWN = new Set([...IDEAS, 'bike servicing near me', 'Bike servicing in Jaipur', 'call Mom and tell her I’ll be late', 'Phone repair near me'].map(plain))
/** The example this is, word for word, or nothing. Only these answers are ever kept on the server, never what a visitor wrote. */
export const exampleOf = (said: string) => (KNOWN.has(plain(said)) ? plain(said) : undefined)
