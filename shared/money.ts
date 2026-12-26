/** Money and distance the way each visitor reads them. Every request keeps the currency it was made in. */
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'AUD', 'BDT', 'BRL', 'CAD', 'CHF', 'CNY', 'EGP', 'HKD', 'IDR', 'ILS', 'JPY', 'KES', 'KRW', 'LKR', 'MXN', 'MYR', 'NGN', 'NOK', 'NPR', 'NZD', 'PHP', 'PKR', 'PLN', 'QAR', 'SAR', 'SEK', 'SGD', 'THB', 'TRY', 'VND', 'ZAR'] as const
export const isCurrency = (c: unknown): c is string => (CURRENCIES as readonly unknown[]).includes(c)

const names = new Intl.DisplayNames('en', { type: 'currency' })
/** "Indian rupees", for the AI's instructions and for labels. */
export const currencyName = (c: string) => names.of(isCurrency(c) ? c : 'INR')!

/** ₹5,800 or $45.50. Cents show only when there are some. Requests made before currencies were added are in rupees. */
export function money(n: number, currency = 'INR') {
  const c = isCurrency(currency) ? currency : 'INR'
  return n.toLocaleString(c === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', ...(Number.isInteger(n) && { minimumFractionDigits: 0, maximumFractionDigits: 0 }) })
}

const ZONES: [RegExp, string][] = [
  [/^Asia\/(Kolkata|Calcutta)$/, 'INR'], [/^Asia\/(Dubai|Muscat)$/, 'AED'], [/^Asia\/Dhaka$/, 'BDT'], [/^Asia\/(Kathmandu|Katmandu)$/, 'NPR'], [/^Asia\/Karachi$/, 'PKR'], [/^Asia\/Colombo$/, 'LKR'],
  [/^Asia\/Singapore$/, 'SGD'], [/^Asia\/(Kuala_Lumpur|Kuching)$/, 'MYR'], [/^Asia\/(Jakarta|Makassar|Jayapura|Pontianak)$/, 'IDR'], [/^Asia\/Manila$/, 'PHP'], [/^Asia\/Bangkok$/, 'THB'], [/^Asia\/(Ho_Chi_Minh|Saigon)$/, 'VND'],
  [/^Asia\/Tokyo$/, 'JPY'], [/^Asia\/Seoul$/, 'KRW'], [/^Asia\/(Shanghai|Urumqi)$/, 'CNY'], [/^Asia\/Hong_Kong$/, 'HKD'], [/^Asia\/Riyadh$/, 'SAR'], [/^Asia\/Qatar$/, 'QAR'], [/^Asia\/(Jerusalem|Tel_Aviv)$/, 'ILS'],
  [/^Europe\/(London|Belfast)$/, 'GBP'], [/^(Europe|Asia)\/Istanbul$/, 'TRY'], [/^Europe\/Zurich$/, 'CHF'], [/^Europe\/Warsaw$/, 'PLN'], [/^Europe\/Stockholm$/, 'SEK'], [/^Europe\/Oslo$/, 'NOK'],
  [/^Europe\/(Amsterdam|Andorra|Athens|Berlin|Bratislava|Brussels|Dublin|Helsinki|Lisbon|Ljubljana|Luxembourg|Madrid|Malta|Monaco|Paris|Riga|Rome|Tallinn|Vienna|Vilnius|Zagreb)$/, 'EUR'],
  [/^Africa\/Lagos$/, 'NGN'], [/^Africa\/Nairobi$/, 'KES'], [/^Africa\/Cairo$/, 'EGP'], [/^Africa\/Johannesburg$/, 'ZAR'],
  [/^Australia\//, 'AUD'], [/^Pacific\/Auckland$/, 'NZD'], [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Montreal|Calgary)$/, 'CAD'], [/^America\/(Mexico_City|Monterrey|Tijuana|Cancun|Merida|Chihuahua)$/, 'MXN'],
  [/^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem|Cuiaba|Campo_Grande)$/, 'BRL'],
]
/** A first guess from the clock's time zone. Anyone can change it in Settings, and a request can name its own. */
export const currencyFor = (zone: string) => ZONES.find(([z]) => z.test(zone))?.[1] ?? 'USD'

const MILES = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Boise|Anchorage|Indiana.*|Kentucky.*)|Pacific\/Honolulu|Europe\/London)$/
export const far = (km: number, zone: string) => (MILES.test(zone) ? `${Math.round(km * 6.21371) / 10} mi` : `${km} km`)

/** Which currencies a sign or a spoken word can mean. "Dollars" fits several countries. */
const SAID: [RegExp, string[]][] = [
  [/₹|(?<!\p{L})(rs|inr|rupa[iy]\p{L}*|rupees?|rupaye)(?!\p{L})|रुप/iu, ['INR', 'PKR', 'LKR', 'NPR']],
  [/\$|(?<!\p{L})(usd|dollars?|bucks?|डॉलर)(?!\p{L})/iu, ['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN']],
  [/€|(?<!\p{L})(eur|euros?)(?!\p{L})/iu, ['EUR']], [/£|(?<!\p{L})(gbp|quid|pounds?)(?!\p{L})/iu, ['GBP', 'EGP']],
  [/¥|(?<!\p{L})(yen|jpy|yuan|rmb|cny)(?!\p{L})/iu, ['JPY', 'CNY']], [/(?<!\p{L})(dirhams?|aed)(?!\p{L})/iu, ['AED']], [/(?<!\p{L})(pesos?)(?!\p{L})/iu, ['MXN', 'PHP']], [/(?<!\p{L})(ringgit|myr)(?!\p{L})/iu, ['MYR']],
  [/(?<!\p{L})(riyals?|sar|qar)(?!\p{L})/iu, ['SAR', 'QAR']], [/(?<!\p{L})(francs?|chf)(?!\p{L})/iu, ['CHF']], [/₩|(?<!\p{L})krw(?!\p{L})/iu, ['KRW']], [/(?<!\p{L})(taka|bdt)(?!\p{L})/iu, ['BDT']], [/₦|(?<!\p{L})naira(?!\p{L})/iu, ['NGN']],
]
/** Does it name any money at all? */
export const namesMoney = (text: string) => SAID.some(([r]) => r.test(text))
/** A price said in some other currency is never written down as this one. */
export const otherMoney = (text: string, currency: string) => SAID.some(([r, all]) => !all.includes(currency) && r.test(text))
