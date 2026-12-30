// Called from a port checkout, with the engine output and site directories.
import { build } from 'vite'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { offline } from './offline.mjs'
import ts from 'typescript'

const launcher = fileURLToPath(new URL('../', import.meta.url))
const root = resolve('web')
const engine = resolve(process.argv[2])
const outDir = resolve(process.argv[3])
if (!outDir.startsWith(resolve('out') + '/') || engine === outDir)
  throw Error('Expected a dedicated output directory under out/')
const entry = join(launcher, 'src/index.ts')
const project = ts.createProgram(
  [join(root, 'adapter.ts'), join(launcher, 'node_modules/vite/client.d.ts')],
  {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    resolveJsonModule: true,
    paths: { '@portarium/web-launcher': [entry] },
    types: [],
    allowArbitraryExtensions: true,
  },
)
const errors = ts.getPreEmitDiagnostics(project)
if (errors.length)
  throw Error(
    ts.formatDiagnostics(errors, {
      getCanonicalFileName: (s) => s,
      getCurrentDirectory: () => process.cwd(),
      getNewLine: () => '\n',
    }),
  )
const hash = createHash('sha256')
// Explicit engine bundles list the entry script first, followed by its assets.
const files = process.argv.slice(4)
if (!files.length) files.push('engine.mjs', 'engine.wasm')
for (const name of files)
  if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(name))
    throw Error('Expected an engine filename: ' + name)
for (const name of files) hash.update(readFileSync(join(engine, name)))
const folder = 'engine-' + hash.digest('hex').slice(0, 12)
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const repository =
  process.env.GITHUB_REPOSITORY ||
  git('remote', 'get-url', 'origin')
    .split(/github\.com[:/]/)
    .pop()
    .replace(/\.git$/, '')
const version = git('describe', '--always', '--tags', '--dirty')
await build({
  configFile: false,
  root,
  base: './',
  publicDir: false,
  resolve: { alias: { '@portarium/web-launcher': entry } },
  define: {
    PORT_BUILD: JSON.stringify({
      source: 'https://github.com/' + repository,
      version,
      engine: './' + folder + '/' + files[0],
    }),
  },
  build: { outDir, emptyOutDir: true },
})
for (const name of files) cpSync(join(engine, name), join(outDir, folder, name))
for (const name of ['portarium.svg', 'portarium.png', 'licenses'])
  cpSync(join(launcher, 'public', name), join(outDir, name), {
    recursive: true,
  })
const manifest = JSON.parse(
  readFileSync(join(launcher, 'public/manifest.webmanifest')),
)
const { title } = JSON.parse(readFileSync(join(root, 'portarium.json')))
writeFileSync(
  join(outDir, 'manifest.webmanifest'),
  JSON.stringify({
    ...manifest,
    name: title + ' · Portarium',
    short_name: title,
  }),
)
offline(outDir)
