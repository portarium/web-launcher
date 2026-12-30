export type Selection = { path: string; file: File }[]
export function select(files: FileList | File[]): Selection {
  return Array.from(files, (file) => ({
    path: file.webkitRelativePath || file.name,
    file,
  }))
}

async function walk(entry: FileSystemEntry): Promise<Selection> {
  if (entry.isFile) {
    const file = await new Promise<File>((ok, fail) =>
      (entry as FileSystemFileEntry).file(ok, fail),
    )
    return [{ path: entry.fullPath.slice(1), file }]
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const files: Selection = []
  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((ok, fail) =>
      reader.readEntries(ok, fail),
    )
    if (!batch.length) return files
    for (const item of batch) files.push(...(await walk(item)))
  }
}

export async function dropped(data: DataTransfer): Promise<Selection> {
  const entries = Array.from(data.items, (item) =>
    item.webkitGetAsEntry?.(),
  ).filter((e) => !!e)
  return entries.length
    ? (await Promise.all(entries.map(walk))).flat()
    : select(data.files)
}

export function size(files: Selection) {
  let bytes = files.reduce((n, item) => n + item.file.size, 0),
    unit = 0
  while (bytes >= 1024 && unit < 4) {
    bytes /= 1024
    unit++
  }
  return (
    Number(bytes.toFixed(1)) + ' ' + ['B', 'KiB', 'MiB', 'GiB', 'TiB'][unit]
  )
}
