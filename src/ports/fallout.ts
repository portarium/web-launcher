import type { Adapter, Session } from '../core'
import type { Selection } from '../files'
import type { Entries } from '../files/zip'
import { instantiate, mountPersistent, stageFiles } from '../runtime'
import { portProfile } from './index'

type Engine = {
  IDBFS: unknown
  FS: Parameters<typeof mountPersistent>[0] & {
    analyzePath: (path: string) => { exists: boolean }
    readFile: (path: string) => Uint8Array
    readdir: (path: string) => string[]
    stat: (path: string) => { mode: number; mtime: Date }
    isDir: (mode: number) => boolean
    unlink: (path: string) => void
    unmount: (path: string) => void
    rmdir: (path: string) => void
    symlink: (target: string, path: string) => void
  }
  webPersistStorage?: () => void
  webQuit?: () => void
  callMain: (args: string[]) => void
}

export function falloutAdapter(
  game: 'fallout1' | 'fallout2',
  language: 'en' | 'ru',
  metadata: Adapter['metadata'],
  cover: string,
  build: { source: string; version: string; engine: string },
): Adapter {
  const profile = portProfile(`${game}-web`, language)
  const cfgName = game === 'fallout1' ? 'fallout.cfg' : 'fallout2.cfg'
  const iniName = game === 'fallout1' ? 'f1_res.ini' : 'f2_res.ini'
  const canvas = document.createElement('canvas')
  const settingsKey = 'portarium:options:' + profile.id
  const oldSettings = localStorage.getItem(game + '-ce-settings')
  if (oldSettings && !localStorage.getItem(settingsKey))
    localStorage.setItem(settingsKey, oldSettings)
  const store = '/persist/' + game
  const config = store + '/' + cfgName
  const rootName = (files: Selection, name: string) =>
    files
      .find((item) => item.path.split('/')[0].toLowerCase() === name)
      ?.path.split('/')[0] || name

  // Keep the previous launcher's OPFS installation in place, without copying DAT files.
  async function oldInstallation(): Promise<Selection> {
    if (!navigator.storage?.getDirectory) return []
    let root: FileSystemDirectoryHandle
    let manifest: File
    try {
      root = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle(game)
      manifest = await (await root.getFileHandle('manifest.json')).getFile()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError')
        return []
      throw error
    }
    const result: Selection = []
    for (const { path, size } of JSON.parse(await manifest.text()).files) {
      const parts = path.split('/')
      const name = parts.pop()
      let dir = root
      for (const part of parts) dir = await dir.getDirectoryHandle(part)
      const file = await (await dir.getFileHandle(name)).getFile()
      if (file.size !== size) throw Error('Incomplete Fallout installation')
      result.push({ path, file })
    }
    return result
  }

  let log = (line: string) => console.debug(line)
  let loaded: ReturnType<typeof openEngine> | undefined
  async function openEngine(files: Selection) {
    const engine = await instantiate<Engine>(
      new URL(build.engine, document.baseURI),
      canvas,
      {
        print: (line: string) => log(line),
        printErr: (line: string) => log(line),
      },
    )
    const fs = engine.FS
    // The original database name includes the exact installation directory case.
    const known = (await indexedDB.databases?.()) || []
    const path = '/game/' + rootName(files, 'data') + '/SAVEGAME'
    const existing = known
      .map((db) => db.name)
      .filter((name) => name?.toLowerCase() === '/game/data/savegame')
    const last = localStorage.getItem(game + ':last-save-path')
    const legacyPath =
      (!files.length && existing.find((name) => name === last)) ||
      existing.find((name) => name === path) ||
      existing[0] ||
      path
    // Pages projects on the same host share IndexedDB. Snapshot the legacy
    // mounts once, then keep each game's config and saves in its own database.
    const saves = store + '/SAVEGAME'
    const flush = await mountPersistent(fs, engine.IDBFS, [store])
    if (!fs.analyzePath(saves).exists) {
      const legacy = [legacyPath, '/persist/config'].filter(
        (path) => !indexedDB.databases || known.some((db) => db.name === path),
      )
      if (legacy.length) await mountPersistent(fs, engine.IDBFS, legacy)
      fs.mkdirTree(saves)
      function copy(from: string, to: string) {
        if (fs.isDir(fs.stat(from).mode)) {
          fs.mkdirTree(to)
          for (const name of fs.readdir(from))
            if (name !== '.' && name !== '..')
              copy(from + '/' + name, to + '/' + name)
        } else fs.writeFile(to, fs.readFile(from))
      }
      if (legacy.includes(legacyPath)) copy(legacyPath, saves)
      const oldConfig = '/persist/config/' + cfgName
      if (fs.analyzePath(oldConfig).exists) copy(oldConfig, config)
      for (const path of legacy) {
        fs.unmount(path)
        fs.rmdir(path)
      }
      await flush()
    }
    return { engine, fs, saves, flush }
  }
  function ready(files: Selection) {
    return (loaded ??= openEngine(files).catch((error) => {
      loaded = undefined
      throw error
    }))
  }

  function storage(
    fallback: Session['storage'],
    selection: () => Selection,
  ): Session['storage'] {
    let legacy = false
    let modified: number | undefined
    async function read() {
      if (!selection().length && !loaded && indexedDB.databases) {
        const known = await indexedDB.databases()
        if (
          !known.some(
            (db) =>
              db.name === store ||
              db.name?.toLowerCase() === '/game/data/savegame',
          )
        )
          return undefined
      }
      const { fs, saves } = await ready(selection())
      const entries: Entries = {}
      modified = undefined
      function collect(dir: string) {
        for (const name of fs.readdir(dir)) {
          if (name === '.' || name === '..') continue
          const path = dir + '/' + name
          const stat = fs.stat(path)
          if (fs.isDir(stat.mode)) collect(path)
          else {
            entries[path.slice(saves.length + 1)] = fs.readFile(path)
            modified = Math.max(modified || 0, stat.mtime.getTime())
          }
        }
      }
      for (const name of fs.readdir(saves)) {
        const dir = saves + '/' + name
        if (
          /^slot\d\d$/i.test(name) &&
          fs.isDir(fs.stat(dir).mode) &&
          fs.readdir(dir).some((n) => /^save\.dat$/i.test(n))
        )
          collect(dir)
      }
      return Object.keys(entries).length ? entries : undefined
    }
    return {
      ...fallback,
      async restore() {
        const fresh = await fallback.restore()
        if (fresh.length) return fresh
        const old = await oldInstallation()
        legacy = old.length > 0
        return old
      },
      async forget() {
        if (!legacy) return fallback.forget()
        await (
          await navigator.storage.getDirectory()
        ).removeEntry(game, { recursive: true })
        legacy = false
      },
      load: read,
      date: async () => modified,
      async save(value) {
        const { fs, saves, flush } = await ready(selection())
        const entries = value as Entries
        // The shared codec already merged occupied slots. Do not rewrite existing saves.
        for (const [name, data] of Object.entries(entries)) {
          if (
            !/^slot\d\d\//i.test(name) ||
            name.split('/').some((p) => !p || p === '.' || p === '..')
          )
            throw Error('Invalid save path')
          const path = saves + '/' + name
          if (fs.analyzePath(path).exists) continue
          fs.mkdirTree(path.slice(0, path.lastIndexOf('/')))
          fs.writeFile(path, data)
        }
        await flush()
      },
      async clear() {
        const { fs, saves, flush } = await ready(selection())
        const entries = await read()
        for (const name of Object.keys(entries || {}))
          fs.unlink(saves + '/' + name)
        await flush()
      },
    }
  }

  function resolution(fs: Engine['FS'], session: Session) {
    const scale = session.settings.scale ? 2 : 1
    const fit = session.settings.resolution === 'fit'
    const [width, height] = session.resolution
    // Fallout centers a fixed 640x480 menu inside the logical framebuffer.
    // In Fit mode let CSS scale that entire frame, including on HiDPI screens.
    // The engine divides SCR_WIDTH and SCR_HEIGHT by SCALE_2X internally.
    const w = fit ? 640 * scale : Math.max(640 * scale, width)
    const h = fit ? 480 * scale : Math.max(480 * scale, height)
    const path = '/game/' + rootName(session.files, iniName)
    const values = {
      SCR_WIDTH: w,
      SCR_HEIGHT: h,
      WINDOWED: 1,
      SCALE_2X: scale === 2 ? 1 : 0,
    }
    const lines = fs.analyzePath(path).exists
      ? new TextDecoder().decode(fs.readFile(path)).split(/\r?\n/)
      : []
    let main = lines.findIndex((line) => /^\s*\[MAIN\]\s*$/i.test(line))
    if (main < 0) {
      lines.unshift('[MAIN]')
      main = 0
    }
    let end = lines.findIndex((line, i) => i > main && /^\s*\[/.test(line))
    if (end < 0) end = lines.length
    for (const [key, value] of Object.entries(values)) {
      const at = lines.findIndex(
        (line, i) =>
          i > main &&
          i < end &&
          new RegExp('^\\s*' + key + '\\s*=', 'i').test(line),
      )
      if (at >= 0) lines[at] = key + '=' + value
      else lines.splice(end++, 0, key + '=' + value)
    }
    fs.writeFile(path, lines.join('\r\n'))
    canvas.width = w
    canvas.height = h
  }

  return {
    ...profile,
    canvas,
    storage,
    rememberOnImport: true,
    worker: './sw.js',
    metadata: {
      ...metadata,
      version: build.version,
      source: build.source,
    },
    artwork(art) {
      const image = new Image()
      image.onload = () => {
        const ctx = art.getContext('2d')!
        art.width = 960
        art.height = 328
        ctx.fillStyle = '#19182b'
        ctx.fillRect(0, 0, 960, 328)
        ctx.drawImage(image, 320, 0)
        const shade = ctx.createLinearGradient(320, 0, 590, 0)
        shade.addColorStop(0, '#19182b')
        shade.addColorStop(1, 'transparent')
        ctx.fillStyle = shade
        ctx.fillRect(320, 0, 270, 328)
      }
      image.src = cover
    },
    async start(session) {
      log = session.log
      const { engine, fs, saves, flush } = await ready(session.files)
      const actual = '/game/' + rootName(session.files, 'data') + '/SAVEGAME'
      await stageFiles(fs, '/game', session.files, session.progress)
      if (actual !== saves && !fs.analyzePath(actual).exists) {
        fs.mkdirTree(actual.slice(0, actual.lastIndexOf('/')))
        fs.symlink(saves, actual)
      }
      const cfg = '/game/' + rootName(session.files, cfgName)
      if (fs.analyzePath(config).exists) fs.writeFile(cfg, fs.readFile(config))
      resolution(fs, session)
      async function persist() {
        if (fs.analyzePath(cfg).exists) {
          const data = fs.readFile(cfg)
          const prior = fs.analyzePath(config).exists
            ? fs.readFile(config)
            : undefined
          if (
            !prior ||
            prior.length !== data.length ||
            data.some((v, i) => v !== prior[i])
          )
            fs.writeFile(config, data)
        }
        await flush()
      }
      const save = () =>
        void persist().catch((error) => {
          log(String(error))
          session.status('Could not save game data')
        })
      engine.webPersistStorage = save
      engine.webQuit = () => setTimeout(session.exit, 0)
      const timer = setInterval(save, 10000)
      session.signal.addEventListener('abort', () => clearInterval(timer), {
        once: true,
      })
      engine.callMain([])
      return {
        flush: persist,
        stop() {
          document.exitPointerLock?.()
          // The Asyncify loop and SDL handlers belong to this page.
          location.reload()
        },
      }
    },
  }
}
