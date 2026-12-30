import type { messages } from '../i18n'

type InstallPrompt = Event & { prompt: () => Promise<void> }
export function install(
  root: HTMLElement,
  t: typeof messages.en,
  worker?: string,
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
  if (!worker || !('serviceWorker' in navigator)) return
  const notice = root.querySelector<HTMLElement>('#notice')!
  navigator.serviceWorker
    .register(worker)
    .then(async (registration) => {
      const update = () => {
        if (registration.waiting) notice.textContent = t.upgrade
      }
      registration.addEventListener('updatefound', () =>
        registration.installing?.addEventListener('statechange', update),
      )
      await navigator.serviceWorker.ready
      notice.textContent = t.offline
      update()
    })
    .catch(console.warn)
}
