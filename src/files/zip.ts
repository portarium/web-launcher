import { unzipSync, zipSync } from 'fflate'
import type { Selection } from './index'
export type Entries = Record<string, Uint8Array>
function pathOf(name: string) {
  const path = name.replaceAll('\\', '/')
  if (
    path.includes(':') ||
    path.includes('\0') ||
    path
      .split('/')
      .some(
        (part) =>
          !part ||
          ['.', '..', '__proto__', 'prototype', 'constructor'].includes(part),
      )
  )
    throw Error('Invalid archive path')
  return path
}

export function unpack(bytes: Uint8Array, limit: number) {
  let remaining = limit
  const seen = new Set<string>()
  return unzipSync(bytes, {
    filter: (entry) => {
      if (entry.name.endsWith('/')) return false
      const path = pathOf(entry.name).toLowerCase()
      remaining -= entry.originalSize
      if (remaining < 0 || seen.has(path) || seen.size >= 10000)
        throw Error('Invalid archive')
      seen.add(path)
      return true
    },
  })
}
export async function readEntries(files: Selection, limit = 64 * 1024 * 1024) {
  const result: Entries = Object.create(null)
  let remaining = limit
  for (const { path, file } of files) {
    if (file.size > limit || (!/\.zip$/i.test(path) && file.size > remaining))
      throw Error('Archive too large')
    const data = new Uint8Array(await file.arrayBuffer())
    const contents = /\.zip$/i.test(path)
      ? unpack(data, remaining)
      : { [path]: data }
    for (const [name, bytes] of Object.entries(contents)) {
      const key = pathOf(name)
      remaining -= bytes.length
      if (remaining < 0 || key in result) throw Error('Invalid files')
      result[key] = bytes
    }
  }
  if (!Object.keys(result).length) throw Error('Empty archive')
  return result
}
export function archive(entries: Entries) {
  for (const path of Object.keys(entries)) pathOf(path)
  return new Uint8Array(zipSync(entries, { level: 0 }))
}
export async function expandGameFiles(
  files: Selection,
  limit = 256 * 1024 * 1024,
): Promise<Selection> {
  const result: Selection = []
  for (const item of files) {
    if (!/\.zip$/i.test(item.path)) {
      result.push(item)
      continue
    }
    for (const [path, data] of Object.entries(
      await readEntries([item], limit),
    )) {
      limit -= data.byteLength
      result.push({
        path,
        file: new File([new Uint8Array(data)], path.split('/').pop()!),
      })
    }
  }
  return result
}
