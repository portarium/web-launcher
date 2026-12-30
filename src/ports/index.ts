import type { Adapter, Option } from '../core'
import type { Selection } from '../files'
import { expandGameFiles } from '../files/zip'
import { vcmiSaves } from './vcmi'
import { nativeSaves } from './saves'
export type Port =
  | '1oom-web'
  | 'arcanum-web'
  | 'fallout1-web'
  | 'fallout2-web'
  | 'heroes3-web'
  | 'space-rangers-web'

function options(port: Port, ru: boolean): Option[] {
  switch (port) {
    case '1oom-web':
      return [
        {
          key: 'smzoom',
          label: ru ? 'Масштаб карты' : 'Starmap zoom',
          initial: '3',
          choices: { 1: '1×', 2: '2×', 3: '3×', 4: '4×' },
        },
        {
          key: 'skipintro',
          label: ru ? 'Пропустить заставку' : 'Skip intro',
          initial: false,
        },
      ]
    case 'arcanum-web':
      return [
        {
          key: 'module',
          label: ru ? 'Модуль' : 'Module',
          initial: 'Arcanum',
          choices(files) {
            const names: Record<string, string> = { Arcanum: 'Arcanum' }
            for (const { path } of files) {
              const name = /^modules\/([^/.]+)(?:\.dat$|\/)/i.exec(path)?.[1]
              if (name) names[name] = name
            }
            return names
          },
        },
        {
          key: 'capture',
          label: ru ? 'Захват мыши' : 'Capture mouse',
          initial: true,
        },
        {
          key: 'cheats',
          label: ru ? 'Чит-коды' : 'Enable cheats',
          initial: false,
        },
      ]
    case 'fallout1-web':
    case 'fallout2-web':
      return [
        {
          key: 'scale',
          label: ru ? 'Двойные пиксели' : 'Double pixels',
          initial: false,
        },
      ]
    case 'space-rangers-web':
      return [
        {
          key: 'language',
          label: ru ? 'Язык игры' : 'Game language',
          initial: 'auto',
          choices(files) {
            const names: Record<string, string> = { auto: ru ? 'Авто' : 'Auto' }
            for (const { path } of files) {
              const code = /^install_([a-z]+)\.txt$/i
                .exec(path)?.[1]
                .toLowerCase()
              if (code) names[code] = code
            }
            return names
          },
        },
        {
          key: 'renderer',
          label: ru ? 'Рендерер' : 'Renderer',
          initial: 'gpu',
          choices: { gpu: 'GPU', sdl: 'SDL' },
        },
      ]
    default:
      return []
  }
}

const required: Record<Port, RegExp[]> = {
  '1oom-web': [/^starmap\.lbx$/i, /^v11\.lbx$/i, /^fonts\.lbx$/i],
  'fallout1-web': [/^master\.dat$/i],
  'fallout2-web': [/^master\.dat$/i],
  'arcanum-web': [/^arcanum1\.dat$/i],
  'heroes3-web': [/^data\/h3bitmap\.lod$/i, /^data\/h3sprite\.lod$/i],
  'space-rangers-web': [/^data\/[^/]+\.pkg$/i, /^cfg\/main\.dat$/i],
}
function wanted(port: Port, path: string) {
  if (/\.app\/|^__macosx\//i.test(path)) return false
  switch (port) {
    case '1oom-web':
      return /\.lbx$/i.test(path)
    case 'arcanum-web':
      return (
        !/\/(movies|save)\//i.test(path) &&
        /^([^/]+\.dat$|modules\/[^/]+(\.(dat|patch\d+)$|\/))/i.test(path)
      )
    case 'heroes3-web':
      return /^(data\/(h3bitmap\.lod|h3sprite\.lod|h3ab_bmp\.lod|h3ab_spr\.lod|h3abp_bm\.lod|h3abp_sp\.lod|h3pbitma\.lod|heroes3\.snd|heroes3-cd2\.snd|h3ab_ahd\.snd)|maps\/.+\.h3[mc]|mp3\/[^/]+\.mp3)$/i.test(
        path,
      )
    case 'space-rangers-web':
      return (
        !/^data\/save\//i.test(path) &&
        /^((data|cfg|mods)\/|[^/]+\.txt$)/i.test(path)
      )
    default:
      return (
        !/^data\/savegame\//i.test(path) &&
        (/^((data|sound)\/|[^/]+\.dat$|ddraw\.ini$)/i.test(path) ||
          (port === 'fallout1-web'
            ? /^(fallout\.cfg|f1_res\.ini)$/i
            : /^(fallout2\.cfg|f2_res\.ini)$/i
          ).test(path))
      )
  }
}

export function portProfile(
  port: Port,
  lang: 'en' | 'ru' = 'en',
): Pick<
  Adapter,
  | 'id'
  | 'options'
  | 'validate'
  | 'prepare'
  | 'requiresIsolation'
  | 'requiresInstallation'
  | 'saves'
  | 'bundledSaves'
> {
  const validate = (files: Selection) => {
    if (
      !required[port].every((re) =>
        files.some((item) => item.file.size && re.test(item.path)),
      )
    )
      throw Error('Missing game data')
  }
  const relative = (files: Selection) => {
    const strip =
      !files.some((item) => required[port][0].test(item.path)) &&
      files.every(
        (item) =>
          item.path.includes('/') &&
          item.path.split('/')[0] === files[0].path.split('/')[0],
      )
    return files.map(({ path, file }) => ({
      file,
      path: strip ? path.split('/').slice(1).join('/') : path,
    }))
  }
  return {
    id: port,
    options: options(port, lang === 'ru'),
    validate,
    requiresInstallation: port === 'space-rangers-web',
    requiresIsolation: ['heroes3-web', 'space-rangers-web'].includes(port),
    saves: port === 'heroes3-web' ? vcmiSaves : nativeSaves(port),
    bundledSaves(files) {
      return relative(files).filter(({ path }) =>
        port.startsWith('fallout')
          ? /^data\/savegame\/slot\d\d\//i.test(path)
          : port === 'arcanum-web' &&
            /^modules\/[^/]+\/save\/slot.+\.(tfaf|tfai|gsi|bmp)$/i.test(path),
      )
    },
    async prepare(files) {
      const source =
        port === '1oom-web'
          ? (
              await expandGameFiles(
                files.filter(({ path }) => /\.(lbx|zip)$/i.test(path)),
              )
            ).map(({ file, path }) => ({
              file,
              path: path.split('/').pop()!.toUpperCase(),
            }))
          : relative(files)
      const unique = new Map<string, Selection[number]>()
      for (const { file, path } of source) {
        if (
          !file.size ||
          path.includes('\\') ||
          path
            .split('/')
            .some((part) => !part || part === '.' || part === '..') ||
          !wanted(port, path)
        )
          continue
        let name = path
        if (port === 'heroes3-web') {
          const [dir, ...rest] = path.split('/')
          name =
            dir.toLowerCase() === 'maps'
              ? 'Maps/' + rest.join('/')
              : (dir.toLowerCase() === 'mp3' ? 'Mp3/' : 'Data/') +
                rest.join('/').toLowerCase()
        }
        unique.set(name, { file, path: name })
      }
      return [...unique.values()]
    },
  }
}
