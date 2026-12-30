import { analytics } from './runtime/analytics'
import { viewport } from './ui/viewport'
import './ui/style.css'
import './ui/tools.css'
import { preferences } from './ui/settings'
import { backups, download } from './ui/backups'
import { install } from './runtime/install'
import { monitor } from './runtime/session'
import type { Session } from './core'
export * from './files/zip'
import { readEntries } from './files/zip'
export * from './ports'
export { falloutAdapter } from './ports/fallout'

import { version } from '../package.json'
import html from './ui/home.html?raw'
import { messages } from './i18n'
import { select, dropped, size, type Selection } from './files'
import { saves } from './storage'
import type { Adapter } from './core'
export * from './core'
export * from './runtime'
export type { Selection } from './files'

export const language = (
  localStorage.getItem('portarium:lang') || navigator.language
).startsWith('ru')
  ? 'ru'
  : 'en'

export function mount(root: HTMLElement, adapter: Adapter) {
  const lang = language,
    t = messages[lang]
  document.documentElement.lang = lang
  root.innerHTML = html
  root
    .querySelectorAll<HTMLElement>('[data-t]')
    .forEach((node) => (node.textContent = t[node.dataset.t as keyof typeof t]))
  const el = <T extends HTMLElement = HTMLElement>(s: string) =>
    root.querySelector<T>(s)!
  const button = (id: string) => el<HTMLButtonElement>('#' + id)
  const { title, description, engine } = adapter.metadata
  const pageTitle =
    (document.title || title).replace(/ — Portarium$/, '') + ' — Portarium'
  document.title = pageTitle
  // Threaded SDL builds can rename the window long after start() resolves.
  const titleNode = document.querySelector('title')
  if (titleNode) {
    new MutationObserver(() => {
      if (document.title !== pageTitle) document.title = pageTitle
    }).observe(titleNode, {
      childList: true,
      characterData: true,
      subtree: true,
    })
  }
  el('#version').textContent = adapter.metadata.version || version
  if (adapter.metadata.source)
    el<HTMLAnchorElement>('nav a').href = adapter.metadata.source
  el('h1').textContent = title
  el('.intro p').textContent = description
  el('#engine').textContent = engine + ' + WebAssembly'
  if (!adapter.demo) {
    el('small span').textContent = adapter.metadata.genre
    el('.summary span').textContent = adapter.metadata.game_files || t.files
    el('[data-t=info]').textContent = adapter.metadata.game_files || description
  }
  const needsIsolation = !!adapter.requiresIsolation && !crossOriginIsolated
  const track = analytics(adapter, needsIsolation)
  install(root, t, adapter.worker, needsIsolation)
  const art = el<HTMLImageElement>('#art')
  if (typeof adapter.artwork === 'string') {
    art.src = adapter.artwork
  } else {
    // The demo draws its own landscape. Port screenshots use the original file.
    const landscape = document.createElement('canvas')
    landscape.id = art.id
    landscape.width = 480
    landscape.height = 164
    landscape.setAttribute('aria-hidden', 'true')
    art.replaceWith(landscape)
    adapter.artwork(landscape)
  }
  button('language').textContent = lang === 'ru' ? 'EN' : 'RU'
  button('language').onclick = () => {
    localStorage.setItem('portarium:lang', lang === 'ru' ? 'en' : 'ru')
    location.reload()
  }
  button('help').onclick = () => el<HTMLDialogElement>('dialog').showModal()
  const fallback = saves(adapter.id)
  const storage = adapter.storage?.(fallback, () => files) ?? fallback
  const play = button('play'),
    drop = el('#drop'),
    game = el('#game'),
    home = el('#home')
  let files: Selection = [],
    kept = false
  const settings = preferences(adapter.id, el('#fields'), t, adapter.options)
  const entries: string[] = []
  const log = (line: string) => {
    entries.push(new Date().toISOString() + ' ' + line)
    if (entries.length > 500) entries.shift()
    if (settings.values.debug) console.debug(line)
  }
  log(title + ' / ' + engine + ' / Launcher ' + version)
  button('log').onclick = () =>
    download(
      adapter.id + '.log',
      new Blob([entries.join('\n')], { type: 'text/plain' }),
    )
  const report = (text: string) => {
    el('#error').textContent = text
    if (text) log(text)
  }
  const refresh = backups(
    root,
    adapter,
    storage,
    t,
    report,
    settings.values,
    track,
  )
  const bar = el<HTMLProgressElement>('progress')
  const progress = (fraction: number) => {
    bar.hidden = false
    bar.value = fraction
  }
  function storageError(error: unknown) {
    log(String(error))
    report(
      error instanceof DOMException && error.name === 'QuotaExceededError'
        ? t.quota
        : t.storage,
    )
  }
  async function busy(action: () => Promise<void>) {
    if (home.inert) return
    home.inert = true
    report('')
    bar.removeAttribute('value')
    bar.hidden = false
    try {
      await action()
    } catch (error) {
      storageError(error)
    } finally {
      home.inert = false
      bar.hidden = true
    }
  }
  function update(next: Selection) {
    files = next
    settings.render(files)
    const ready = files.length > 0
    play.disabled =
      !ready || needsIsolation || (!!adapter.requiresInstallation && !kept)
    el('#clear').hidden = !ready && !kept
    el('#clear').textContent = kept ? t.forget : t.clear
    el('#remember').hidden = !ready || kept
    el('.choices').hidden = ready || kept
    el('.summary b').textContent = ready
      ? files.length === 1
        ? files[0].file.name
        : t.files + ' · ' + files.length
      : t.drop
    el('.summary span').textContent = ready
      ? size(files) + (kept ? ' · ' + t.kept : '')
      : hint
    drop.classList.toggle('ready', ready)
    log('Files: ' + files.length + ' / ' + size(files))
  }
  const hint = adapter.demo ? t.hint : adapter.metadata.game_files || t.files
  function accept(source: Selection | Promise<Selection>) {
    if (kept) return
    return busy(async () => {
      const nextBeforeImport = files
      try {
        let next = await source
        const bundled = adapter.bundledSaves?.(next)
        if (adapter.prepare) next = await adapter.prepare(next, progress)
        if (!next.length) throw Error()
        adapter.validate?.(next)
        update(next)
        track('game_files_ready')
        if (adapter.rememberOnImport) {
          try {
            report(t.copying)
            await storage.remember(next, progress)
            track('game_files_saved')
            kept = true
            update(await storage.restore())
            report('')
          } catch (error) {
            storageError(error)
          }
        }
        await refresh()
        if (bundled?.length && adapter.saves && confirm(t.bundled)) {
          try {
            const previous = await storage.load()
            const value = adapter.saves.decode(
              await readEntries(bundled),
              previous,
              String(settings.values.module || 'Arcanum'),
            )
            await storage.save(value)
            track('save_imported')
            await refresh()
          } catch {
            report(t.invalidSave)
          }
        }
      } catch (error) {
        log(String(error))
        if (files !== nextBeforeImport) return report(t.storage)
        track('game_files_rejected')
        report(adapter.demo ? t.invalid : hint)
      }
    })
  }
  update([])
  void busy(async () => {
    try {
      const saved = await storage.restore()
      kept = saved.length > 0
      if (kept) adapter.validate?.(saved)
      update(saved)
      if (kept) track('game_files_restored')
    } catch (error) {
      kept = true
      update([])
      throw error
    }
    await refresh()
  })
  button('remember').onclick = () => {
    if (confirm(t.keep))
      void busy(async () => {
        report(t.copying)
        await storage.remember(files, progress)
        track('game_files_saved')
        kept = true
        update(await storage.restore())
        report('')
      })
  }
  button('clear').onclick = () => {
    if (!kept || confirm(t.remove))
      void busy(async () => {
        if (kept) await storage.forget()
        track('game_files_cleared')
        kept = false
        update([])
      })
  }
  root.querySelectorAll<HTMLInputElement>('#drop input').forEach((input, i) => {
    button(i ? 'folder' : 'browse').onclick = () => input.click()
    input.onchange = () => {
      if (input.files?.length) void accept(select(input.files))
      input.value = ''
    }
  })
  drop.ondragover = (e) => {
    e.preventDefault()
    if (!kept) drop.classList.add('over')
  }
  drop.ondragleave = () => drop.classList.remove('over')
  drop.ondrop = (e) => {
    e.preventDefault()
    drop.classList.remove('over')
    if (e.dataTransfer && !home.inert && !kept)
      void accept(dropped(e.dataTransfer))
  }
  button('full').hidden = !document.fullscreenEnabled
  button('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : game.requestFullscreen()
  play.onclick = () =>
    busy(async () => {
      if (adapter.requiresIsolation && !crossOriginIsolated) {
        report(t.isolation)
        return
      }
      track('game_launch_attempt')
      report(t.loading)
      const control = new AbortController()
      const canvas = adapter.canvas ?? document.createElement('canvas')
      // SDL2 queries #canvas directly when sizing the WebGL buffer and binding input.
      canvas.id = 'canvas'
      canvas.tabIndex = 0
      el('#canvas').replaceWith(canvas)
      const status = (value: string) => {
        el('#game [role=status]').textContent = value
      }
      status('')
      const session: Session = {
        files,
        canvas,
        lang,
        storage,
        signal: control.signal,
        status,
        log,
        progress,
        settings: { ...settings.values },
        resolution: settings.resolution(),
        exit: () => button('exit').click(),
      }
      try {
        log('Starting ' + JSON.stringify(session.resolution))
        const running = await adapter.start(session)
        game.dataset.display = String(session.settings.display)
        game.style.setProperty('--aspect', String(canvas.width / canvas.height))
        home.hidden = true
        game.hidden = false
        viewport(root, game, session)
        monitor(session, running, el('#fps'), () => status(t.storage))
        canvas.focus()
        button('reset').hidden = !running.restart
        button('reset').onclick = () => {
          track('game_restart_requested')
          running.restart?.()
        }
        button('exit').onclick = async () => {
          if (game.inert) return
          game.inert = true
          if (document.fullscreenElement) void document.exitFullscreen()
          try {
            await running.flush?.()
          } catch {
            status(t.storage)
            game.inert = false
            return
          }
          track('game_exit')
          control.abort()
          try {
            await running.stop()
            await refresh()
            log('Stopped')
          } catch (error) {
            log(String(error))
            report(t.storage)
          } finally {
            game.hidden = true
            game.inert = false
            home.hidden = false
            play.focus()
            button('exit').onclick = button('reset').onclick = null
          }
        }
        report('')
        track('game_start')
      } catch (error) {
        track('game_launch_failed')
        control.abort()
        log(String(error))
        report(t.failed)
      }
    })
}
