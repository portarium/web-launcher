import type { messages } from '../i18n'

type InstallPrompt = Event & { prompt: () => Promise<void> }
export function install(
  root: HTMLElement,
  t: typeof messages.en,
  worker?: string,
  needsIsolation = false,
) {
  const button = root.querySelector<HTMLButtonElement>('#install')!
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    button.hidden = false
    button.onclick = () => {
      button.hidden = true
      void (event as InstallPrompt).prompt()
    }
  })
  window.addEventListener('appinstalled', () => (button.hidden = true))
  const preparing = root.querySelector<HTMLElement>('#preparing')!
  function failed() {
    if (needsIsolation) preparing.textContent = t.prepareFailed
  }
  if (needsIsolation) {
    preparing.hidden = false
    preparing.textContent = t.preparing
  }
  if (!worker || !('serviceWorker' in navigator)) return failed()
  if (needsIsolation) {
    // Pages needs one navigation under the worker to apply COOP/COEP.
    // Never interrupt an installation, including a multi-GB OPFS copy.
    if (navigator.serviceWorker.controller) {
      preparing.textContent = t.isolation
    } else {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          const home = root.querySelector<HTMLElement>('#home')!
          if (!home.inert) return location.reload()
          const observer = new MutationObserver(() => {
            if (home.inert) return
            observer.disconnect()
            location.reload()
          })
          observer.observe(home, {
            attributes: true,
            attributeFilter: ['inert'],
          })
        },
        { once: true },
      )
    }
  }
  const notice = root.querySelector<HTMLElement>('#notice')!
  navigator.serviceWorker
    .register(worker)
    .then(async (registration) => {
      const installing = registration.installing
      const update = () => {
        if (installing?.state === 'redundant') failed()
        if (registration.waiting) notice.textContent = t.upgrade
      }
      installing?.addEventListener('statechange', update)
      update()
      registration.addEventListener('updatefound', () =>
        registration.installing?.addEventListener('statechange', update),
      )
      await navigator.serviceWorker.ready
      notice.textContent = t.offline
      update()
    })
    .catch((error) => {
      console.warn(error)
      failed()
    })
}
