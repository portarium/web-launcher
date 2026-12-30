import type { Option } from '../core'

const tips = {
  resolution: [
    'Sets the game’s resolution in pixels. Higher resolutions can show more of the map and make text smaller.',
    'Задаёт разрешение игры в пикселях. При высоком разрешении видно больше карты, а текст может стать мельче.',
  ],
  fallout: [
    'Fit window scales Fallout’s original 640 × 480 frame to the window. Choose a higher resolution to see more of the map with smaller text and menus.',
    '«По размеру окна» увеличивает исходный кадр Fallout 640 × 480 до размеров окна. При более высоком разрешении видно больше карты, но текст и меню мельче.',
  ],
  demo: [
    'Sets the space for the game. Fit window uses the whole window. Signal Run always draws 400 × 236 pixels.',
    'Задаёт размер области игры. «По размеру окна» занимает всё окно. Сама игра Signal Run всегда рисует кадр 400 × 236.',
  ],
  display: [
    'Controls how the frame is scaled. Fit window keeps its shape. Original size avoids enlarging a smaller image inside a frame. Stretch fills the area and may distort the picture.',
    'Определяет, как масштабировать кадр. «По размеру окна» сохраняет пропорции. «Исходный размер» не увеличивает небольшое изображение в рамке. «Растянуть» заполняет всю область и может исказить картинку.',
  ],
  fps: [
    'Shows how many frames the browser draws per second. The game may update at a different rate.',
    'Показывает, сколько кадров в секунду выводит браузер. Частота обновления самой игры может отличаться.',
  ],
  debug: [
    'Also prints the launcher log to the browser console. You can download the log even when this is off.',
    'Дублирует журнал запуска в консоль браузера. Скачать журнал можно и без этой настройки.',
  ],
  scale: [
    'Makes each game pixel cover a 2 × 2 block. At 1280 × 960 you see the same area as at 640 × 480, with larger text and controls.',
    'Увеличивает каждый пиксель игры до блока 2 × 2. При 1280 × 960 видно столько же карты, сколько при 640 × 480, а текст и кнопки крупнее.',
  ],
  motion: [
    'Makes the crystals float up and down. Turn it off to keep them still.',
    'Кристаллы плавно движутся вверх и вниз. Выключите, чтобы они оставались неподвижными.',
  ],
  smzoom: [
    'Sets how far you can zoom out on the star map. The window width limits the maximum zoom.',
    'Задаёт, насколько можно отдалить звёздную карту. Максимальное отдаление зависит от ширины окна.',
  ],
  skipintro: [
    'Skips the opening sequence at launch.',
    'Пропускает вступительную заставку при запуске.',
  ],
  module: [
    'Selects the adventure to load. Each installed module has its own saves.',
    'Выбирает приключение для запуска. У каждого установленного модуля свои сохранения.',
  ],
  capture: [
    'Keeps the pointer inside the game while you play. Press Esc to release it.',
    'Удерживает указатель в игре. Нажмите Esc, чтобы освободить его.',
  ],
  cheats: [
    'Allows cheat commands during play.',
    'Разрешает использовать чит-коды во время игры.',
  ],
  language: [
    'Selects the game language from the installed files. The launcher language stays the same.',
    'Выбирает язык игры из установленных файлов. Язык лаунчера остаётся прежним.',
  ],
  renderer: [
    'Selects how the game draws graphics. Try SDL if the GPU option causes visual glitches.',
    'Выбирает способ отрисовки игры. Попробуйте SDL, если в режиме GPU изображение искажается.',
  ],
}

export function settingHint(id: string, field: Option, lang: string) {
  let key = field.key
  if (key === 'resolution') {
    if (id.startsWith('fallout')) key = 'fallout'
    if (id === 'signal-run') key = 'demo'
  }
  return (
    field.description ?? tips[key as keyof typeof tips]?.[lang === 'ru' ? 1 : 0]
  )
}

// Keep the description associated with its control even when the bubble is hidden.
export function hints(container: HTMLElement) {
  let active: HTMLElement | undefined
  function close() {
    if (active) active.hidden = true
    active = undefined
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close()
  })
  document.addEventListener('pointerdown', (e) => {
    if (
      !active?.parentElement
        ?.querySelector('.setting-name')
        ?.contains(e.target as Node)
    )
      close()
  })
  function position() {
    if (!active) return
    const bounds = active.parentElement
      ?.querySelector('.setting-name')
      ?.getBoundingClientRect()
    if (!bounds || bounds.bottom < 0 || bounds.top > innerHeight) return close()
    const { width, height } = active.getBoundingClientRect()
    const above = bounds.top - height - 6
    active.style.left =
      Math.max(8, Math.min(bounds.left, innerWidth - width - 8)) + 'px'
    active.style.top =
      Math.max(
        8,
        Math.min(
          above >= 8 ? above : bounds.bottom + 6,
          innerHeight - height - 8,
        ),
      ) + 'px'
  }
  window.addEventListener('resize', position)
  window.addEventListener('scroll', position, true)
  container.closest('details')?.addEventListener('toggle', close)

  return function attach(
    label: HTMLLabelElement,
    name: HTMLSpanElement,
    description: string,
    key: string,
  ) {
    const control = label.querySelector('select,input')!
    const row = document.createElement('div')
    row.className = 'setting'
    name.className = 'setting-name'
    const tip = document.createElement('span')
    tip.id = 'hint-' + key
    tip.setAttribute('role', 'tooltip')
    tip.textContent = description
    tip.hidden = true
    control.setAttribute('aria-describedby', tip.id)
    row.append(label, tip)
    function show() {
      close()
      active = tip
      tip.hidden = false
      position()
    }
    name.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') show()
    }
    name.onpointerleave = (e) => {
      if (e.pointerType === 'mouse' && active === tip) close()
    }
    row.addEventListener('focusin', (e) => {
      if ((e.target as Element).matches(':focus-visible')) show()
    })
    row.addEventListener('focusout', () => {
      if (active === tip) close()
    })
    name.onclick = (e) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        e.preventDefault()
        if (active === tip) close()
        else show()
      }
    }
    return row
  }
}
