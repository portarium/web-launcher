export function saves(id: string) {
  const db = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('portarium:' + id, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('saves')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  async function run(write: boolean, value?: unknown) {
    const connection = await db
    return new Promise<unknown>((resolve, reject) => {
      const tx = connection.transaction(
        'saves',
        write ? 'readwrite' : 'readonly',
      )
      const store = tx.objectStore('saves')
      const req = write ? store.put(value, 'current') : store.get('current')
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
    })
  }
  return { load: () => run(false), save: (value: unknown) => run(true, value) }
}
