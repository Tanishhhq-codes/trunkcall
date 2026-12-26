/** Small, honest statistics for the understanding test. All rates run from 0 to 1. */

/** Wilson score interval: where the true rate probably lies, given what was seen. With nothing seen it is anywhere. */
export function wilson(successes: number, n: number, z = 1.96): { low: number; high: number } {
  if (n <= 0) return { low: 0, high: 1 }
  const p = successes / n
  const zz = (z * z) / n
  const middle = (p + zz / 2) / (1 + zz)
  const half = (z / (1 + zz)) * Math.sqrt((p * (1 - p)) / n + zz / (4 * n))
  // At the ends the formula is exactly 0 or 1; rounding must not say otherwise.
  return { low: successes <= 0 ? 0 : Math.max(0, middle - half), high: successes >= n ? 1 : Math.min(1, middle + half) }
}

/** When something never happened in n tries, its true rate is below about 3/n (95% sure). A rough figure, close from n = 30. */
export const ruleOfThree = (n: number) => (n <= 0 ? 1 : Math.min(1, 3 / n))

/** Nearest rank: the smallest value with at least p percent of all values at or below it. Always a value that was really seen. Null when there are none. */
export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length, Math.max(1, Math.ceil((p * sorted.length) / 100))) - 1]!
}
