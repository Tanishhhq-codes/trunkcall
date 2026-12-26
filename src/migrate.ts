/** The app was called trunkcall. What people saved under the old keys is copied to the new ones once; the old copy stays as a backup. */
export const OLD_KEYS = ['v1', 'v2', 'reminded', 'voice4'].map((k) => `rova.${k}`)
export function migrate(store: Pick<Storage, 'getItem' | 'setItem'>) {
  for (const old of OLD_KEYS) {
    const key = old.replace('rova', 'trunkcall')
    const value = store.getItem(old)
    if (value !== null && store.getItem(key) === null) store.setItem(key, value)
  }
}
