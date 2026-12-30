import type { Selection } from '../files'
import type { Entries } from '../files/zip'
import type { saves } from '../storage'

export type Settings = Record<string, string | boolean>
export type Option = {
  key: string
  label: string
  description?: string
  initial: string | boolean
  choices?:
    Record<string, string> | ((files: Selection) => Record<string, string>)
}
export type Session = {
  canvas: HTMLCanvasElement
  files: Selection
  storage: ReturnType<typeof saves>
  signal: AbortSignal
  status: (value: string) => void
  lang: 'en' | 'ru'
  settings: Settings
  resolution: [number, number]
  log: (message: string) => void
  progress: (fraction: number) => void
  exit: () => void
}
export type Running = {
  stop: () => void | Promise<void>
  restart?: () => void
  suspend?: (hidden: boolean) => void
  flush?: () => Promise<void>
}
export type Adapter = {
  id: string
  metadata: {
    title: string
    description: string
    genre: string
    engine: string
    game_files?: string
    version?: string
    source?: string
  }
  artwork: string | ((canvas: HTMLCanvasElement) => void)
  canvas?: HTMLCanvasElement
  storage?: (
    fallback: Session['storage'],
    selection: () => Selection,
  ) => Session['storage']
  rememberOnImport?: boolean
  options?: Option[]
  prepare?: (
    files: Selection,
    progress: Session['progress'],
  ) => Promise<Selection>
  bundledSaves?: (files: Selection) => Selection
  validate?: (files: Selection) => void
  requiresIsolation?: boolean
  requiresInstallation?: boolean
  demo?: boolean
  worker?: string
  saves?: {
    encode: (value: unknown) => Entries
    decode: (entries: Entries, previous?: unknown, module?: string) => unknown
    describe?: (value: unknown) => string
  }
  start: (session: Session) => Promise<Running>
}
