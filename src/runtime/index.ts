export type EmscriptenGame = {
  FS: { writeFile: (path: string, data: string | Uint8Array) => void }
}
export async function instantiate<T extends EmscriptenGame>(
  url: URL,
  canvas: HTMLCanvasElement,
  options: Record<string, unknown> = {},
) {
  const { default: factory } = await import(/* @vite-ignore */ url.href)
  return factory({
    ...options,
    canvas,
    locateFile: (file: string) => new URL(file, url).href,
  }) as Promise<T>
}
export * from './filesystem'
