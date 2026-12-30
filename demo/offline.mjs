import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const assets = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
  .map(
    (entry) =>
      entry.parentPath.slice(5) +
      (entry.parentPath === 'dist' ? '' : '/') +
      entry.name,
  )
  .sort()
const hash = createHash('sha256')
for (const path of assets)
  hash.update(path).update(readFileSync('dist/' + path))
const script = readFileSync('src/runtime/sw.js', 'utf8')
writeFileSync(
  'dist/sw.js',
  script
    .replace('__BUILD__', hash.digest('hex').slice(0, 16))
    .replace('__ASSETS__', JSON.stringify(assets)),
)
