import './ui/style.css'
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
  el('h1').textContent = title
  el('.intro p').textContent = description
  el('#engine').textContent = engine + ' + WebAssembly'
  adapter.artwork(el<HTMLCanvasElement>('#art'))
  button('language').textContent = lang === 'ru' ? 'EN' : 'RU'
  button('language').onclick = () => {
    localStorage.setItem('portarium:lang', lang === 'ru' ? 'en' : 'ru')
    location.reload()
  }
  button('help').onclick = () => el<HTMLDialogElement>('dialog').showModal()
  const storage = saves(adapter.id)
  const play = button('play'),
    drop = el('#drop'),
    game = el('#game'),
    home = el('#home')
  let files: Selection = [],
    generation = 0
  function update(next: Selection, error = '') {
    generation++
    files = next
    const ready = files.length > 0
    play.disabled = !ready
    el('#clear').hidden = !ready
    el('.choices').hidden = ready
    el('.summary b').textContent = ready
      ? files.length === 1
        ? files[0].file.name
        : t.files + ' · ' + files.length
      : t.drop
    el('.summary span').textContent = ready ? size(files) : t.hint
    el('#error').textContent = error
    drop.classList.toggle('ready', ready)
  }
  function accept(next: Selection) {
    try {
      if (!next.length) throw Error()
      adapter.validate?.(next)
      update(next)
    } catch {
      update([], t.invalid)
    }
  }
  update([])
  button('clear').onclick = () => update([])
  root.querySelectorAll<HTMLInputElement>('input').forEach((input, i) => {
    button(i ? 'folder' : 'browse').onclick = () => input.click()
    input.onchange = () => {
      if (input.files?.length) accept(select(input.files))
      input.value = ''
    }
  })
  drop.ondragover = (e) => {
    e.preventDefault()
    drop.classList.add('over')
  }
  drop.ondragleave = () => drop.classList.remove('over')
  drop.ondrop = async (e) => {
    e.preventDefault()
    drop.classList.remove('over')
    if (!e.dataTransfer || home.inert) return
    update([])
    const current = generation
    try {
      const next = await dropped(e.dataTransfer)
      if (current === generation) accept(next)
    } catch {
      if (current === generation) update([], t.invalid)
    }
  }
  button('full').hidden = !document.fullscreenEnabled
  button('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : game.requestFullscreen()
  play.onclick = async () => {
    home.inert = true
    el('#error').textContent = t.loading
    const control = new AbortController()
    const canvas = document.createElement('canvas')
    canvas.id = 'screen'
    canvas.tabIndex = 0
    el('#screen').replaceWith(canvas)
    try {
      const running = await adapter.start({
        files,
        canvas,
        lang,
        storage,
        signal: control.signal,
        status: (value) => {
          el('[role=status]').textContent = value
        },
      })
      home.hidden = true
      game.hidden = false
      canvas.focus()
      button('reset').hidden = !running.restart
      button('reset').onclick = () => running.restart?.()
      button('exit').onclick = () => {
        if (document.fullscreenElement) void document.exitFullscreen()
        control.abort()
        running.stop()
        game.hidden = true
        home.hidden = false
        play.focus()
        button('exit').onclick = button('reset').onclick = null
      }
      el('#error').textContent = ''
    } catch (error) {
      control.abort()
      console.error(error)
      el('#error').textContent = t.failed
    } finally {
      home.inert = false
    }
  }
}
