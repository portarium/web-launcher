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
