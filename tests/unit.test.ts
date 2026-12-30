import { it, expect } from 'vitest'
import { select, size } from '../src/files'
it('accepts any file including zero bytes', () => {
  const files = select([
    new File([], 'empty.bin'),
    new File(['x'.repeat(1536)], 'hello'),
  ])
  expect(files.map((x) => x.path)).toEqual(['empty.bin', 'hello'])
  expect(size(files)).toBe('1.5 KiB')
})
it('preserves directory paths', () => {
  const file = Object.assign(new File([], 'test'), {
    webkitRelativePath: 'dir/test',
  })
  expect(select([file])[0].path).toBe('dir/test')
})

import { archive, unpack, expandGameFiles } from '../src/files/zip'
import { codec } from '../demo/saves'
import { zipSync } from 'fflate'

it('validates the save format and state before replacement', () => {
  expect(codec.decode(unpack(archive(codec.encode(18)), 1024))).toBe(18)
  for (const n of [-1, 7, 9, NaN, 99.5])
    expect(() => codec.decode(codec.encode(n))).toThrow()
  expect(() => codec.decode({ 'other.json': new Uint8Array() })).toThrow()
})
it('rejects traversal and large uncompressed archives', () => {
  expect(() =>
    unpack(zipSync({ '../sample': new Uint8Array([1]) }), 1000),
  ).toThrow()
  expect(() => unpack(zipSync({ large: new Uint8Array(1025) }), 1024)).toThrow()
})
it('can expand archived game files for adapters that need them', async () => {
  const data = zipSync({ 'data/example.lbx': new Uint8Array([1, 2]) })
  const result = await expandGameFiles(
    select([new File([new Uint8Array(data)], 'game.ZIP')]),
  )
  expect(result[0].path).toBe('data/example.lbx')
  expect(result[0].file.size).toBe(2)
})
