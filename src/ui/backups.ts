import type { Adapter } from '../core'
import type { saves } from '../storage'
import { select } from '../files'
import { archive, readEntries } from '../files/zip'
import type { messages } from '../i18n'

export function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

export function backups(
  root: HTMLElement,
  adapter: Adapter,
  storage: ReturnType<typeof saves>,
  t: typeof messages.en,
  report: (message: string) => void,
  settings: import('../core').Settings,
  track: (event: 'save_imported' | 'save_exported') => void,
) {
  const get = (id: string) => root.querySelector<HTMLButtonElement>('#' + id)!
  const codec = adapter.saves
  if (!codec) {
    get('saves').hidden = true
    return async () => {}
  }
  const input = root.querySelector<HTMLInputElement>('#backup')!
  async function refresh() {
    const value = await storage.load()
    const date = await storage.date()
    const empty = value === undefined
    get('saved').textContent = empty
      ? t.empty
      : [
          codec?.describe?.(value) ?? t.saved,
          date
            ? new Date(date).toLocaleString(document.documentElement.lang)
            : '',
        ]
          .filter(Boolean)
          .join('\n')
    get('erase').disabled = get('export').disabled = empty
  }
  async function task(fn: () => Promise<void>) {
    const panel = get('home')
    panel.inert = true
    report('')
    try {
      await fn()
      await refresh()
    } catch {
      report(t.invalidSave)
    } finally {
      panel.inert = false
    }
  }
  get('import').onclick = () => input.click()
  input.onchange = () => {
    if (input.files?.length) {
      const files = select(input.files)
      void task(async () => {
        const previous = await storage.load()
        const value = codec.decode(
          await readEntries(files),
          previous,
          String(settings.module || 'Arcanum'),
        )
        if (value === undefined) throw Error()
        if (previous === undefined || confirm(t.replace)) {
          await storage.save(value)
          track('save_imported')
        }
      })
    }
    input.value = ''
  }
  get('export').onclick = () =>
    task(async () => {
      const zip = archive(codec.encode(await storage.load()))
      download(
        adapter.id + '-saves.zip',
        new Blob([zip], { type: 'application/zip' }),
      )
      track('save_exported')
    })
  get('erase').onclick = () =>
    task(async () => {
      if (confirm(t.deleteSave)) await storage.clear()
    })
  return refresh
}
