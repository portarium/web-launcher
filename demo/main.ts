import { codec } from './saves'
import { mount, instantiate, language, type EmscriptenGame } from '../src'
import metadata from './portarium.json'
import { landscape } from './art'
type Game = EmscriptenGame & {
  _boot: (state: number) => number
  _move_player: (x: number, y: number) => number
  _draw: (time: number) => void
  _stop_game: () => void
}

if (language === 'ru')
  metadata.description =
    'Проведите робота по парящему острову. Соберите четыре кристалла за минимум ходов.'
mount(document.querySelector('#app')!, {
  id: 'signal-run',
  metadata,
  demo: true,
  worker: import.meta.env.PROD ? './sw.js' : undefined,
  saves: codec,
  options: [
    {
      key: 'motion',
      label: language === 'ru' ? 'Анимация кристаллов' : 'Animate crystals',
      initial: true,
    },
  ],

  artwork: landscape,
  async start({
    canvas,
    files,
    signal,
    storage,
    status,
    lang,
    settings,
    progress,
    log,
    resolution,
  }) {
    canvas.width = 400
    canvas.height = 236
    const url = new URL('game.mjs', document.baseURI)
    progress(0.1)
    log('Signal Run · ' + resolution.join('x'))
    const game = await instantiate<Game>(url, canvas, {
      print: log,
      printErr: log,
    })
    progress(0.8)
    game.FS.writeFile(
      '/selection.json',
      JSON.stringify(
        files.map(({ file, path }) => ({ path, size: file.size })),
      ),
    )
    const saved = await storage.load()
    const initial = 2 + 2 * 8
    let state = typeof saved === 'number' ? saved : initial
    const boot = () => {
      if (game._boot(state)) throw Error('SDL startup failed')
    }
    boot()
    function report() {
      const mask = (state >> 6) & 15
      const count = mask.toString(2).split('1').length - 1
      const label = lang === 'ru' ? 'Ходы' : 'Moves'
      const hint =
        lang === 'ru'
          ? 'Стрелки или соседняя клетка'
          : 'Arrow keys or tap a neighboring tile'
      const win = lang === 'ru' ? 'Победа!' : 'All crystals collected!'
      status(
        '◆ ' +
          count +
          '/4   ·   ' +
          label +
          ' ' +
          (state >> 10) +
          '   ·   ' +
          (mask === 15 ? win : hint),
      )
    }
    report()
    const save = () => {
      report()
      void storage
        .save(state)
        .catch(() =>
          status(lang === 'ru' ? 'Ошибка сохранения' : 'Save failed'),
        )
    }
    function move(dx: number, dy: number) {
      const next = game._move_player(dx, dy)
      if (next !== state) {
        state = next
        save()
      }
    }
    const keys: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      KeyW: [0, -1],
      KeyS: [0, 1],
      KeyA: [-1, 0],
      KeyD: [1, 0],
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (keys[e.code]) {
          e.preventDefault()
          move(...keys[e.code])
        }
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        const bounds = canvas.getBoundingClientRect()
        const a = (((e.clientX - bounds.left) * 400) / bounds.width - 200) / 30
        const b = (((e.clientY - bounds.top) * 236) / bounds.height - 42) / 15
        const dx = Math.round((a + b) / 2) - (state & 7),
          dy = Math.round((b - a) / 2) - ((state >> 3) & 7)
        if (Math.abs(dx) + Math.abs(dy) === 1) move(dx, dy)
      },
      { signal },
    )
    if (settings.resolution !== 'fit')
      canvas.style.maxWidth =
        'min(100%, ' +
        Math.min(resolution[0], (resolution[1] * 400) / 236) +
        'px)'
    progress(1)
    let frame = 0
    function render(t: number) {
      game._draw(settings.motion ? t : 0)
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return {
      suspend(hidden) {
        cancelAnimationFrame(frame)
        if (!hidden) frame = requestAnimationFrame(render)
      },
      stop() {
        cancelAnimationFrame(frame)
        game._stop_game()
      },
      restart() {
        game._stop_game()
        state = initial
        boot()
        save()
        canvas.focus()
      },
    }
  },
})
