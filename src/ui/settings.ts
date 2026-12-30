import { hints, settingHint } from './hints'
import type { Option, Settings } from '../core'
import type { Selection } from '../files'
import type { messages } from '../i18n'

export function preferences(
  id: string,
  container: HTMLElement,
  t: typeof messages.en,
  options: Option[] = [],
) {
  const attachHint = hints(container)
  const key = 'portarium:options:' + id
  let stored: Settings = {}
  try {
    stored = JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {}
  const values: Settings = {}
  const minimum = ['arcanum-web', 'heroes3-web'].includes(id)
    ? 800
    : id.startsWith('fallout')
      ? 640
      : 320
  const fields: Option[] = [
    {
      key: 'resolution',
      label: t.resolution,
      initial: 'fit',
      choices: {
        fit: t.fit,
        ...Object.fromEntries(
          [
            ...(minimum <= 320 ? ['320x240'] : []),
            ...(minimum <= 640 ? ['640x480'] : []),
            '800x600',
            '960x720',
            '1024x768',
            '1152x864',
            '1280x720',
            '1280x800',
            '1280x960',
            '1366x768',
            '1440x810',
            '1440x900',
            '1536x864',
            '1600x900',
            '1600x1200',
            '1680x1050',
            '1920x1080',
            '1920x1200',
            '1920x1440',
            '2560x1440',
          ].map((x) => [x, x.replace('x', ' × ')]),
        ),
      },
    },
    {
      key: 'display',
      label: t.display,
      initial: 'fit',
      choices: { fit: t.fit, native: t.native, stretch: t.stretch },
    },
    { key: 'fps', label: t.fps, initial: false },
    { key: 'debug', label: t.debug, initial: false },
    ...options,
  ]
  let updateSizes = () => {}
  window.addEventListener('resize', () => updateSizes())
  function render(files: Selection) {
    container.replaceChildren()
    for (const field of fields) {
      const label = document.createElement('label')
      const name = document.createElement('span')
      name.textContent = field.label
      label.append(name)
      const choice = stored[field.key] ?? field.initial
      const commit = (v: string | boolean) => {
        values[field.key] = stored[field.key] = v
        localStorage.setItem(key, JSON.stringify(stored))
      }
      if (field.choices) {
        const items =
          typeof field.choices === 'function'
            ? field.choices(files)
            : field.choices
        const select = document.createElement('select')
        const populate = () => {
          select.replaceChildren()
          for (const [value, text] of Object.entries(items)) {
            if (field.key === 'resolution' && value !== 'fit') {
              const [width, height] = value.split('x').map(Number)
              if (width > window.innerWidth || height > window.innerHeight)
                continue
            }
            select.add(new Option(text, value))
          }
          // Keep the preferred preset in storage when it temporarily doesn't fit.
          select.value = String(stored[field.key] ?? field.initial)
          if (select.selectedIndex < 0) select.selectedIndex = 0
          select.disabled = !select.length
          values[field.key] = select.value
        }
        if (field.key === 'resolution') updateSizes = populate
        populate()
        select.onchange = () => commit(select.value)
        label.append(select)
      } else {
        const toggle = document.createElement('input')
        toggle.type = 'checkbox'
        toggle.checked = choice === true
        values[field.key] = toggle.checked
        toggle.onchange = () => commit(toggle.checked)
        label.append(toggle)
      }
      const description = settingHint(id, field, document.documentElement.lang)
      container.append(
        description ? attachHint(label, name, description, field.key) : label,
      )
    }
  }
  function resolution(): [number, number] {
    if (values.resolution === 'fit')
      return [window.innerWidth, window.innerHeight]
    const [w, h] = String(values.resolution).split('x').map(Number)
    return [w, h]
  }
  return { render, values, resolution }
}
