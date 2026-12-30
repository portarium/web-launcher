import type { Session } from '../core'

// Layout changes never resize the game's drawing buffer or restart the runtime.
export function viewport(
  root: HTMLElement,
  game: HTMLElement,
  session: Session,
) {
  const {
    settings,
    resolution: [width, height],
    canvas,
    signal,
  } = session
  const toolbar = game.querySelector<HTMLElement>('.toolbar')!
  const versionHeight = 24
  root.style.setProperty('--version-height', versionHeight + 'px')
  let timer = 0
  let edgeTouch = false
  function hide() {
    clearTimeout(timer)
    game.classList.remove('controls-open')
  }
  function show() {
    game.classList.add('controls-open')
    clearTimeout(timer)
    timer = window.setTimeout(hide, 3200)
  }
  function layout() {
    const fill =
      settings.resolution === 'fit' ||
      width + 2 > innerWidth ||
      height + 2 + versionHeight > innerHeight ||
      document.fullscreenElement === game
    root.classList.toggle('playing-fit', fill)
    root.classList.toggle('playing-frame', !fill)
    hide()
  }
  root.style.setProperty('--frame-width', width + 'px')
  root.style.setProperty('--frame-height', height + 'px')
  layout()
  window.addEventListener('resize', layout, { signal })
  document.addEventListener('fullscreenchange', layout, { signal })
  game.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || document.pointerLockElement) return
      const top = game.getBoundingClientRect().top
      if (e.clientY - top <= 8 || toolbar.contains(e.target as Node)) show()
      else if (e.clientY > top + toolbar.offsetHeight + 12) hide()
    },
    { signal },
  )
  game.addEventListener(
    'pointerdown',
    (e) => {
      edgeTouch = false
      if (toolbar.contains(e.target as Node)) return
      if (
        e.pointerType === 'touch' &&
        e.clientY - game.getBoundingClientRect().top < 32
      ) {
        edgeTouch = true
        e.stopPropagation()
      } else hide()
    },
    { signal, capture: true },
  )
  // Reveal only after the tap, so it cannot activate a newly exposed button.
  game.addEventListener(
    'click',
    (e) => {
      if (!edgeTouch || !e.detail) return
      edgeTouch = false
      e.stopPropagation()
      show()
    },
    { signal, capture: true },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Tab' || !e.shiftKey) return
      if (toolbar.contains(document.activeElement)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      document.exitPointerLock?.()
      show()
      toolbar.querySelector('button')?.focus()
    },
    { signal, capture: true },
  )
  toolbar.addEventListener(
    'click',
    () => {
      canvas.focus({ preventScroll: true })
      hide()
    },
    { signal },
  )
  signal.addEventListener(
    'abort',
    () => {
      hide()
      root.classList.remove('playing-fit', 'playing-frame')
      root.style.removeProperty('--frame-width')
      root.style.removeProperty('--frame-height')
      root.style.removeProperty('--version-height')
    },
    { once: true },
  )
}
