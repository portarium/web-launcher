import type { Entries } from '../src/files/zip'
export const codec = {
  encode(value: unknown) {
    const data = JSON.stringify({ id: 'signal-run', version: 1, state: value })
    return { 'signal-run.json': new TextEncoder().encode(data) }
  },
  decode(entries: Entries) {
    const files = Object.keys(entries)
    if (files.length !== 1 || files[0] !== 'signal-run.json')
      throw Error('Expected Signal Run save')
    const { id, version, state } = JSON.parse(
      new TextDecoder().decode(entries[files[0]]),
    )
    const x = state & 7,
      y = (state >> 3) & 7
    if (
      id !== 'signal-run' ||
      version !== 1 ||
      !Number.isInteger(state) ||
      state < 0 ||
      state > 1024001023 ||
      x > 5 ||
      y > 5 ||
      [11, 31, 43, 24, 4].includes(10 * x + y)
    )
      throw Error('Invalid state')
    return state as number
  },
  describe(value: unknown) {
    const n = Number(value)
    return (
      'Signal Run · ◆ ' +
      ((n >> 6) & 15).toString(2).split('1').slice(1).length +
      '/4 · ' +
      (n >> 10) +
      ' ↦'
    )
  },
}
