import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

export function offline(dir) {
  const assets = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
    .map((entry) =>
      relative(dir, join(entry.parentPath, entry.name)).replaceAll('\\', '/'),
    )
    .sort()
  const hash = createHash('sha256')
  for (const path of assets)
    hash.update(path).update(readFileSync(join(dir, path)))
  const script = readFileSync(
    new URL('../src/runtime/sw.js', import.meta.url),
    'utf8',
  )
  writeFileSync(
    join(dir, 'sw.js'),
    script
      .replace('__CACHE_KEY__', "'" + hash.digest('hex').slice(0, 16) + "';")
      .replace('__ASSETS__', JSON.stringify(assets)),
  )
}
