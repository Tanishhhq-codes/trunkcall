/** Which of the listed shops someone means: "2", "the second one", "call raju motor". One index, several when it could be more than one, or none. */
const FILL = new Set('call calls phone ring please pls the a an to one shop wala wali waale ko ka ki ke karo kar kardo do dena lagao ji and at from number no option pick choose me mujhe usko isko unko'.split(' '))
const ORDER: Record<string, number> = { first: 1, '1st': 1, pehla: 1, pehle: 1, second: 2, '2nd': 2, doosra: 2, dusra: 2, dusre: 2, third: 3, '3rd': 3, teesra: 3, tisra: 3, fourth: 4, '4th': 4, chautha: 4, fifth: 5, '5th': 5, sixth: 6, '6th': 6, last: -1 }
const split = (s: string) => s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
export function whichShop(said: string, names: string[]): number[] {
  const words = split(said).filter((w) => !FILL.has(w))
  if (!words.length) return []
  if (words.length === 1) {
    const n = /^\d$/.test(words[0]!) ? Number(words[0]) : ORDER[words[0]!]
    if (n) return names[n < 0 ? names.length - 1 : n - 1] !== undefined ? [n < 0 ? names.length - 1 : n - 1] : []
  }
  const score = names.map((name) => { const has = split(name); return words.filter((w) => has.some((h) => h === w || (w.length > 3 && (h.startsWith(w) || w.startsWith(h) && h.length > 3)))).length / words.length })
  const best = Math.max(...score, 0)
  return best > 0.5 ? score.flatMap((s, i) => (s === best ? [i] : [])) : []
}
