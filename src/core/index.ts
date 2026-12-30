import type { Selection } from '../files'
import type { saves } from '../storage'
export type Session = {
  canvas: HTMLCanvasElement
  files: Selection
  storage: ReturnType<typeof saves>
  signal: AbortSignal
  status: (value: string) => void
  lang: 'en' | 'ru'
}
export type Adapter = {
  id: string
  metadata: {
    title: string
    description: string
    genre: string
    engine: string
  }
  artwork: (canvas: HTMLCanvasElement) => void
  validate?: (files: Selection) => void
  start: (
    session: Session,
  ) => Promise<{ stop: () => void; restart?: () => void }>
}
