import type { Adapter } from '../core'

type Action =
  | 'game_files_ready'
  | 'game_files_rejected'
  | 'game_files_restored'
  | 'game_files_saved'
  | 'game_files_cleared'
  | 'game_launch_attempt'
  | 'game_start'
  | 'game_launch_failed'
  | 'game_exit'
  | 'game_restart_requested'
  | 'game_installed'
  | 'save_imported'
  | 'save_exported'

export function analytics(adapter: Adapter, needsIsolation: boolean) {
  if (
    adapter.demo ||
    needsIsolation ||
    location.origin !== 'https://portarium.github.io' ||
    !location.pathname.startsWith('/' + adapter.id + '/')
  )
    return () => {}

  // Never wait for the gallery or Google to start a game.
  const script = document.createElement('script')
  script.src = '/analytics.js'
  script.dataset.game = adapter.id
  const pending: Action[] = []
  let ready = false
  function track(name: Action) {
    if (ready)
      window.dispatchEvent(new CustomEvent('portarium:event', { detail: name }))
    else if (
      pending.length < 32 &&
      localStorage.getItem('portarium:analytics') === 'yes'
    )
      pending.push(name)
  }
  script.onload = () => {
    ready = true
    pending.splice(0).forEach(track)
  }
  document.head.append(script)
  window.addEventListener('appinstalled', () => track('game_installed'))
  return track
}
