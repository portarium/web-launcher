import { it, expect } from 'vitest'
import { portProfile, type Port } from '../src/ports'
import { nativeSaves } from '../src/ports/saves'
import { stageFiles, mountPersistent } from '../src/runtime/filesystem'
const data = new Uint8Array([1, 2, 3])
const files = (...paths: string[]) =>
  paths.map((path) => ({
    path,
    file: new File([data], path.split('/').pop()!),
  }))
const examples: Record<Port, string[]> = {
  '1oom-web': ['STARMAP.LBX', 'fonts.lbx', 'V11.LBX'],
  'fallout1-web': ['Master.dat', 'data/items/foo'],
  'fallout2-web': ['master.dat', 'fallout2.cfg'],
  'heroes3-web': ['Data/H3bitmap.lod', 'data/h3sprite.lod', 'Maps/foo.h3m'],
  'arcanum-web': ['arcanum1.dat', 'modules/Arcanum.dat'],
  'space-rangers-web': [
    'cfg/main.dat',
    'data/sample.pkg',
    'install_english.txt',
  ],
}
for (const port of Object.keys(examples) as Port[]) {
  it('checks and filters ' + port, async () => {
    const profile = portProfile(port)
    const input = files(
      ...[...examples[port], 'game.exe', '../junk'].map(
        (path) => 'root/' + path,
      ),
    )
    const result = await profile.prepare!(input, () => {})
    expect(result).toHaveLength(examples[port].length)
    profile.validate!(result)
    expect(() => profile.validate!(result.slice(1))).toThrow()
  })
}
it('renumbers occupied Fallout slots and ignores duplicates', () => {
  const codec = nativeSaves('fallout1-web')
  const initial = { 'SLOT01/save.dat': data }
  expect(codec.decode(initial, initial)).toEqual(initial)
  expect(
    codec.decode({ 'SAVEGAME/slot01/save.dat': new Uint8Array([5]) }, initial),
  ).toEqual({ ...initial, 'SLOT02/save.dat': new Uint8Array([5]) })
  expect(() => codec.decode({ 'SLOT01/file': data })).toThrow()
})
it('keeps Arcanum module saves together', () => {
  const codec = nativeSaves('arcanum-web')
  const entries = {
    'Slot0001.tfai': data,
    'Slot0001.tfaf': data,
    'Slot0001Example.gsi': data,
  }
  expect(Object.keys(codec.decode(entries, undefined, 'Test'))).toContain(
    'Test/Slot0001Example.gsi',
  )
  expect(() => codec.decode({ 'Slot0001.tfai': data })).toThrow()
})
it('checks 1oom headers and selects Ranger saves', () => {
  const valid = new Uint8Array(64)
  valid.set(new TextEncoder().encode('1oomSAVE'))
  expect(nativeSaves('1oom-web').decode({ '1oom_save1.bin': valid })).toEqual({
    '1oom_save1.bin': valid,
  })
  expect(() =>
    nativeSaves('1oom-web').decode({ '1oom_save1.bin': data }),
  ).toThrow()
  expect(
    nativeSaves('space-rangers-web').decode({ 'saves/game.sav': data }),
  ).toEqual({ 'game.sav': data })
})
it('stages files and serializes IDBFS sync calls', async () => {
  const ops: unknown[] = []
  const fs = {
    mkdirTree: (path: string) => ops.push(path),
    writeFile: (path: string) => ops.push(path),
    mount: () => {},
    syncfs: (load: boolean, cb: () => void) => {
      ops.push(load)
      cb()
    },
  }
  const flush = await mountPersistent(fs, {}, ['/save'])
  await stageFiles(fs, '/game', files('data/items'), () => {})
  await Promise.all([flush(), flush()])
  expect(ops).toEqual([
    '/save',
    true,
    '/game/data',
    '/game/data/items',
    false,
    false,
  ])
  await expect(
    stageFiles(fs, '/game', files('../test'), () => {}),
  ).rejects.toThrow()
})

it('requires a completed local installation for the OPFS-backed Rangers engine', () => {
  expect(portProfile('space-rangers-web').requiresInstallation).toBe(true)
  expect(portProfile('heroes3-web').requiresInstallation).toBe(false)
})

it('checks VCMI chunks, preserves scenario folders and merges saves', () => {
  const codec = portProfile('heroes3-web').saves!
  const bytes = new TextEncoder().encode(
    'VCMI\x01\0\0\0' +
      ['META', 'HEAD', 'GAME', 'RPLY']
        .map((id) => id + '\x01\0\0\0\x01\0\0\0x')
        .join(''),
  )
  const previous = { 'One/Test.vsgm1': bytes }
  const merged = codec.decode(
    { 'Saves/Two/Test.vsgm1': bytes, 'settings.json': data },
    previous,
  )
  expect(codec.encode(merged)).toEqual({ ...previous, 'Two/Test.vsgm1': bytes })
  expect(codec.describe!(merged)).toContain('Two/Test')
  for (const invalid of [data, bytes.subarray(0, 8), bytes.subarray(0, -1)])
    expect(() => codec.decode({ 'Test.vsgm1': invalid }, previous)).toThrow()
  for (const path of ['test.gm1', '../other.vsgm1', 'Saves//a.vsgm1'])
    expect(() => codec.decode({ [path]: bytes })).toThrow()
  expect(() =>
    codec.decode({ 'a.vsgm1': bytes, 'Saves/A.vsgm1': bytes }),
  ).toThrow()
})
