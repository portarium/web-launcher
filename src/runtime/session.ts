import type { Session, Running } from '../core'
export function monitor(
  session: Session,
  running: Running,
  element: HTMLElement,
  fail: () => void,
) {
  const { signal, settings, canvas } = session
  canvas.oncontextmenu = (e) => e.preventDefault()
  let frame = 0,
    frames = 0,
    since = performance.now()
  function fps(time: number) {
    frames++
    if (time - since >= 500) {
      element.textContent =
        Math.round((frames * 1000) / (time - since)) + ' FPS'
      since = time
      frames = 0
    }
    frame = requestAnimationFrame(fps)
  }
  element.hidden = !settings.fps
  element.textContent = ''
  if (settings.fps) frame = requestAnimationFrame(fps)
  signal.addEventListener('abort', () => cancelAnimationFrame(frame), {
    once: true,
  })
  document.addEventListener(
    'visibilitychange',
    () => {
      running.suspend?.(document.hidden)
      if (document.hidden) void running.flush?.().catch(fail)
    },
    { signal },
  )
  if (running.flush)
    window.addEventListener(
      'beforeunload',
      (event) => {
        event.preventDefault()
        event.returnValue = true
      },
      { signal },
    )
}
