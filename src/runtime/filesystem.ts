import type { Selection } from '../files'
import type { EmscriptenGame } from './index'

type FS = EmscriptenGame['FS'] & {
  mkdirTree: (path: string) => void
  mount: (backend: unknown, options: object, path: string) => void
  syncfs: (populate: boolean, callback: (error?: unknown) => void) => void
}
export async function mountPersistent(
  fs: FS,
  backend: unknown,
  paths: string[],
) {
  for (const path of paths) {
    fs.mkdirTree(path)
    fs.mount(backend, {}, path)
  }
  const sync = (populate: boolean) =>
    new Promise<void>((resolve, reject) =>
      fs.syncfs(populate, (error) => (error ? reject(error) : resolve())),
    )
  await sync(true)
  let queue = Promise.resolve()
  return () => (queue = queue.catch(() => {}).then(() => sync(false)))
}

export async function stageFiles(
  fs: Pick<FS, 'mkdirTree' | 'writeFile'> & {
    createDataFile?: (
      parent: string,
      name: string,
      bytes: Uint8Array,
      read: boolean,
      write: boolean,
      canOwn: boolean,
    ) => void
  },
  directory: string,
  files: Selection,
  progress: (fraction: number) => void,
) {
  const total = files.reduce((n, { file }) => n + file.size, 0)
  let written = 0
  for (const { path, file } of files) {
    if (
      path.includes('\\') ||
      path.includes('\0') ||
      path.split('/').some((p) => !p || p === '.' || p === '..')
    )
      throw Error('Invalid game path')
    const full = directory.replace(/\/$/, '') + '/' + path
    const parent = full.slice(0, full.lastIndexOf('/')) || '/'
    fs.mkdirTree(parent)
    const bytes = new Uint8Array(await file.arrayBuffer())
    // Transfer ownership of large DAT files to MEMFS without another copy.
    if (fs.createDataFile)
      fs.createDataFile(
        parent,
        full.slice(full.lastIndexOf('/') + 1),
        bytes,
        true,
        true,
        true,
      )
    else fs.writeFile(full, bytes)
    written += file.size
    progress(total ? written / total : 1)
  }
}
