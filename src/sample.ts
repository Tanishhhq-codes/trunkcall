import type { Shop } from '../shared/core.ts'
import { questions } from './script.ts'
import { newJob, newShop } from './store.ts'

export { recording, SCRIPTS } from './script.ts'
export const sampleJob = () => {
  const shop = (name: string, km: number, rating: number, ratings: number): Shop => newShop({ name, km, rating, ratings, phone: 'Made-up shop', mode: 'sample' })
  return newJob({ currency: 'INR', what: 'Bike servicing', place: '', questions, sample: true, shops: [shop('Sample Motors', 1.2, 4.6, 210), shop('Sample Auto Care', 2.4, 4.1, 88), shop('Sample Service Point', 3.1, 3.9, 41)] })
}
