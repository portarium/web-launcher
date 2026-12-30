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
  let timer = 0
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
      width >= innerWidth ||
      height >= innerHeight ||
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
      if (
        !root.classList.contains('playing-fit') ||
        document.pointerLockElement
      )
        return
      if (e.clientY <= 8 || toolbar.contains(e.target as Node)) show()
      else if (e.clientY > toolbar.offsetHeight + 12) hide()
    },
    { signal },
  )
  game.addEventListener(
    'pointerdown',
    (e) => {
      if (
        !root.classList.contains('playing-fit') ||
        toolbar.contains(e.target as Node)
      )
        return
      if (e.pointerType === 'touch' && e.clientY < 32) {
        e.preventDefault()
        e.stopPropagation()
        show()
      } else hide()
    },
    { signal, capture: true },
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        e.key !== 'Tab' ||
        !e.shiftKey ||
        !root.classList.contains('playing-fit')
      )
        return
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
    },
    { once: true },
  )
}
