import type { Entries } from '../files/zip'

// VCMI SaveFileFormat.h. Check the container before accepting a save.
// Engine version, mods and the compressed payload are checked by VCMI.
function checkSave(data: Uint8Array) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const tag = (offset: number) =>
    String.fromCharCode(...data.subarray(offset, offset + 4))
  if (tag(0) !== 'VCMI') throw Error('Invalid VCMI save')
  let offset = 8
  for (const chunk of ['META', 'HEAD', 'GAME', 'RPLY']) {
    if (tag(offset) !== chunk || offset + 12 > data.length)
      throw Error('Missing VCMI save chunk')
    const length = view.getUint32(offset + 4, true)
    const size = view.getUint32(offset + 8, true)
    if (!length || !size || size > 1024 ** 3) throw Error('Invalid chunk size')
    offset += 12 + length
  }
  if (offset !== data.length) throw Error('Invalid VCMI save length')
}

export const vcmiSaves = {
  encode(value: unknown) {
    return value as Entries
  },
  describe(value: unknown) {
    return Object.keys(value as Entries)
      .map((path) => path.replace(/\.vsgm1$/i, ''))
      .join(' · ')
  },
  decode(entries: Entries, previous?: unknown) {
    const output: Entries = { ...(previous as Entries) }
    const used = new Map(
      Object.keys(output).map((key) => [key.toLowerCase(), key]),
    )
    const imported = new Set<string>()
    for (const [path, bytes] of Object.entries(entries)) {
      if (!/\.vsgm1$/i.test(path) || path.startsWith('__MACOSX/')) continue
      const name = path.replace(/^Saves\//i, '')
      if (
        name
          .split('/')
          .some(
            (part) =>
              !part ||
              part === '.' ||
              part === '..' ||
              /[\\:\x00-\x1f]/.test(part),
          )
      )
        throw Error('Invalid save path')
      checkSave(bytes)
      const key = name.toLowerCase()
      if (imported.has(key)) throw Error('Duplicate VCMI save')
      imported.add(key)
      output[used.get(key) ?? name] = bytes
    }
    if (!imported.size) throw Error('No VCMI saves')
    return output
  },
}
