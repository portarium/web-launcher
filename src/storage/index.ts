import type { Selection } from '../files'

type Installation =
  | {
      folder: string
      entries: { path: string; name: string; size: number; modified: number }[]
    }
  | { files: Selection }

export function saves(id: string) {
  const db = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('portarium:' + id, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('saves')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  async function run<T>(
    key: string,
    operation: 'read' | 'write' | 'remove' = 'read',
    value?: T,
  ) {
    const connection = await db
    return new Promise<T | undefined>((resolve, reject) => {
      const tx = connection.transaction(
        'saves',
        operation === 'read' ? 'readonly' : 'readwrite',
      )
      const store = tx.objectStore('saves')
      const req =
        operation === 'read'
          ? store.get(key)
          : operation === 'write'
            ? store.put(value, key)
            : store.delete(key)
      if (key === 'current' && operation !== 'read') {
        if (operation === 'remove') store.delete('date')
        else store.put(Date.now(), 'date')
      }
      tx.oncomplete = () =>
        resolve(operation === 'read' ? req.result : undefined)
      tx.onabort = () => reject(tx.error)
    })
  }
  async function root() {
    return (await navigator.storage.getDirectory()).getDirectoryHandle(
      'portarium-' + encodeURIComponent(id),
      { create: true },
    )
  }
  async function restore() {
    const record = await run<Installation>('installation')
    if (!record) return []
    if ('files' in record) return record.files
    const folder = await (await root()).getDirectoryHandle(record.folder)
    const files: Selection = []
    for (const [i, entry] of record.entries.entries()) {
      const blob = await (await folder.getFileHandle(String(i))).getFile()
      if (blob.size !== entry.size) throw Error('Incomplete installation')
      files.push({
        path: entry.path,
        file: new File([blob], entry.name, { lastModified: entry.modified }),
      })
    }
    return files
  }
  async function forget() {
    const record = await run<Installation>('installation')
    if (record && 'folder' in record) {
      try {
        await (await root()).removeEntry(record.folder, { recursive: true })
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NotFoundError'))
          throw error
      }
    }
    await run('installation', 'remove')
  }
  async function remember(
    files: Selection,
    progress: (fraction: number) => void,
  ) {
    if (await run('installation')) throw Error('Installation already exists')
    if (navigator.storage?.persist)
      await navigator.storage.persist().catch(() => false)
    if (
      !navigator.storage?.getDirectory ||
      typeof FileSystemFileHandle === 'undefined' ||
      !FileSystemFileHandle.prototype.createWritable
    ) {
      await run<Installation>('installation', 'write', { files })
      return
    }
    const base = await root(),
      folder = crypto.randomUUID()
    const directory = await base.getDirectoryHandle(folder, { create: true })
    const total = files.reduce((n, { file }) => n + file.size, 0)
    let done = 0
    try {
      const entries = []
      for (const [i, { path, file }] of files.entries()) {
        const handle = await directory.getFileHandle(String(i), {
          create: true,
        })
        const output = await handle.createWritable()
        await file
          .stream()
          .pipeThrough(
            new TransformStream({
              transform(chunk, controller) {
                done += chunk.length
                progress(done / (total || 1))
                controller.enqueue(chunk)
              },
            }),
          )
          .pipeTo(output)
        entries.push({
          path,
          name: file.name,
          size: file.size,
          modified: file.lastModified,
        })
      }
      await run<Installation>('installation', 'write', { folder, entries })
    } catch (error) {
      await base.removeEntry(folder, { recursive: true })
      throw error
    }
  }
  return {
    load: () => run('current'),
    save: (value: unknown) => run('current', 'write', value),
    date: () => run<number>('date'),
    clear: () => run('current', 'remove'),
    restore,
    remember,
    forget,
  }
}
