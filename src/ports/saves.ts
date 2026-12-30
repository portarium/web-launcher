import type { Entries } from '../files/zip'
import type { Port } from './index'

function groups(port: Port, files: Entries, mod: string) {
  const result = new Map<string, Entries>()
  for (const [path, data] of Object.entries(files)) {
    const parts = path.split('/')
    const name = parts.at(-1)!
    if (parts.includes('__MACOSX') || !data.length) continue
    let key = name,
      suffix = ''
    switch (port) {
      case '1oom-web':
        if (
          !/^1oom_save_?\d+\.bin$/i.test(name) ||
          data.length < 64 ||
          new TextDecoder().decode(data.slice(0, 8)) !== '1oomSAVE'
        )
          continue
        key = name.toLowerCase()
        break
      case 'space-rangers-web':
        if (!/\.sav$/i.test(name)) continue
        break
      case 'fallout1-web':
      case 'fallout2-web': {
        const at = parts.findIndex((part) => /^slot\d\d$/i.test(part))
        if (at < 0 || at === parts.length - 1) continue
        key = parts[at].toUpperCase()
        suffix = '/' + parts.slice(at + 1).join('/')
        break
      }
      case 'arcanum-web': {
        const match = /^slot(\d{4}|auto)(.*\.(?:gsi|bmp|tfai|tfaf))$/i.exec(
          name,
        )
        if (!match) continue
        const module =
          parts.at(-2)?.toLowerCase() === 'save' ? parts.at(-3) : parts.at(-2)
        key =
          (module || mod) +
          '/Slot' +
          (match[1].toLowerCase() === 'auto' ? 'Auto' : match[1])
        suffix = match[2]
        break
      }
      default:
        continue
    }
    if (!result.has(key)) result.set(key, Object.create(null))
    const slot = result.get(key)!
    if (suffix in slot) throw Error('Duplicate save entry')
    slot[suffix] = data
  }
  return result
}
export function nativeSaves(port: Port) {
  return {
    encode: (value: unknown) => value as Entries,
    describe: (value: unknown) =>
      [...groups(port, value as Entries, 'Arcanum').keys()].join(' · '),
    decode(entries: Entries, previous?: unknown, module = 'Arcanum') {
      const output: Entries = { ...(previous as Entries) }
      const used = groups(port, output, module)
      let valid = 0
      for (const [slot, files] of groups(port, entries, module)) {
        const fallout = port.startsWith('fallout')
        const arcanum = port === 'arcanum-web'
        const suffixes = Object.keys(files)
        if (
          fallout &&
          !suffixes.some((name) => name.toLowerCase() === '/save.dat')
        )
          continue
        if (
          arcanum &&
          !['.tfaf', '.tfai', '.gsi'].every((ext) =>
            suffixes.some((name) => name.toLowerCase().endsWith(ext)),
          )
        )
          continue
        valid++
        const same = (existing: Entries) =>
          suffixes.length === Object.keys(existing).length &&
          suffixes.every((name) => {
            const data = files[name],
              other = existing[name]
            return (
              other?.length === data.length &&
              data.every((byte, i) => byte === other[i])
            )
          })
        let target = slot
        if (used.has(slot) && same(used.get(slot)!)) continue
        if (
          (arcanum && used.has(slot)) ||
          (fallout && (used.has(slot) || !/^SLOT(0[1-9]|10)$/.test(slot)))
        ) {
          const max = fallout ? 10 : 9999
          const prefix = fallout ? 'SLOT' : slot.split('/')[0] + '/Slot'
          let n = 1
          while (n <= max) {
            target = prefix + String(n++).padStart(fallout ? 2 : 4, '0')
            if (!used.has(target)) break
          }
          if (used.has(target)) throw Error('No free save slot')
        }
        for (const suffix of suffixes) output[target + suffix] = files[suffix]
        used.set(target, files)
      }
      if (!valid) throw Error('No valid saves')
      return output
    },
  }
}
