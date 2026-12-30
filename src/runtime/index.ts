export type EmscriptenGame = {
  FS: { writeFile: (path: string, data: string | Uint8Array) => void }
}
export async function instantiate<T extends EmscriptenGame>(
  url: URL,
  canvas: HTMLCanvasElement,
) {
  const { default: factory } = await import(/* @vite-ignore */ url.href)
  return factory({
    canvas,
    locateFile: (file: string) => new URL(file, url).href,
  }) as Promise<T>
}
