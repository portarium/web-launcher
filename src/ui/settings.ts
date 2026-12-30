import type { Option, Settings } from '../core'
import type { Selection } from '../files'
import type { messages } from '../i18n'

export function preferences(
  id: string,
  container: HTMLElement,
  t: typeof messages.en,
  options: Option[] = [],
) {
  const key = 'portarium:options:' + id
  let stored: Settings = {}
  try {
    stored = JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {}
  const values: Settings = {}
  const fields: Option[] = [
    {
      key: 'resolution',
      label: t.resolution,
      initial: 'fit',
      choices: {
        fit: t.fit,
        ...Object.fromEntries(
          [
            ...(id.startsWith('fallout') ? [] : ['320x240']),
            '640x480',
            '960x720',
            '800x600',
            '1024x768',
            '1280x720',
            '1280x800',
            '1366x768',
            '1600x900',
            '1440x900',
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
  function render(files: Selection) {
    container.replaceChildren()
    for (const field of fields) {
      const label = document.createElement('label')
      label.textContent = field.label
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
        for (const [value, text] of Object.entries(items))
          select.add(new Option(text, value))
        select.value = String(choice)
        if (select.selectedIndex < 0) select.selectedIndex = 0
        select.disabled = !select.length
        values[field.key] = select.value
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
      container.append(label)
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
