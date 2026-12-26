import { describe, expect, it } from 'vitest'
import { whichShop } from '../shared/pick.ts'
const names = ['M S STAR MOTORS', 'Bike Repair Market', 'Bike Zone Bike Service & Repair', 'Honda Point', 'Raju Motor Bike Service center', '2Wheels by GoMechanic - Saifi Byk Point']
describe('whichShop', () => {
  it.each<[string, number[]]>([['call raju motor', [4]], ['raju motors ko call karo', [4]], ['2', [1]], ['the second one', [1]], ['last one', [5]], ['number 3', [2]], ['bike repair', [1, 2]], ['9', []], ['call my friend Aman', []], ['dentist near me', []], ['tell mom I am late', []], ['call', []]])('%s', (said, at) => expect(whichShop(said, names)).toEqual(at))
})
