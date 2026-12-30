// A 480 x 164 pixel landscape. Keep the left side quiet for the title.
export function landscape(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  let seed = 43
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function box(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  const sky = c.createLinearGradient(0, 0, 0, 140)
  ;['#363369', '#935190', '#ee7871', '#ffb266', '#ffdf94'].forEach((s, i) =>
    sky.addColorStop(i / 4, s),
  )
  c.fillStyle = sky
  c.fillRect(0, 0, 480, 164)
  for (let i = 0; i < 150; i++)
    box(rand() * 480, rand() * 62, 1, 1, '#ffe3b6aa')
  for (const [x, y] of [
    [227, 42],
    [310, 18],
    [417, 30],
    [452, 52],
    [258, 14],
  ]) {
    box(x - 2, y, 5, 1, '#fff0cd')
    box(x, y - 2, 1, 5, '#fff0cd')
  }
  for (let i = -28; i <= 28; i++) {
    const r = Math.floor(Math.sqrt(784 - i * i))
    box(322 - r, 76 + i, 2 * r, 1, '#fff2ae')
  }
  for (let i = 0; i < 46; i++) {
    const x = rand() * 480,
      y = 32 + rand() * 58
    box(x, y, 4 + rand() * 42, 1, '#ffc18299')
    if (i % 3 === 0) box(x + 7, y - 2, rand() * 17, 2, '#ffb48599')
  }
  for (let layer = 0; layer < 3; layer++) {
    let noise = 0
    for (let x = 0; x < 480; x++) {
      noise = noise * 0.97 + rand() * 2 - 1
      const y =
        84 +
        layer * 16 +
        Math.sin(x * 0.039 + layer * 6) * 12 +
        Math.cos(x * 0.092 + layer) * 6 +
        noise +
        21 * Math.exp(-(((x - 312) / 44) ** 2))
      box(x, y, 1, 170, ['#b65670', '#753f6b', '#3d325e'][layer])
      if (layer === 2 && rand() < 0.46)
        pine(x, y + 5, 5 + rand() * 13, '#3d325e')
    }
  }
  function pine(x: number, y: number, h: number, col: string) {
    box(x, y - h, 2, h, col)
    for (let j = 1; j < 6; j++) {
      for (let k = 0; k < 5; k++) {
        const w = Math.ceil(((j + k) * h) / 47)
        box(
          x - w,
          y - h + h * (j * 0.14 + k * 0.05),
          2 * w + 1,
          Math.ceil(h * 0.06),
          col,
        )
      }
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = rand() * 480
    pine(x, 165, 15 + rand() * 22 + Math.abs(x - 318) * 0.12, '#231f41')
  }
  for (const [x, h] of [
    [210, 86],
    [228, 65],
    [464, 128],
    [439, 83],
    [451, 99],
    [480, 101],
  ])
    pine(x, 169, h, '#17182e')
  for (let x = 318; x < 480; x += 3) {
    const y =
      121 + Math.floor(Math.abs(x - 387) / 20) * 2 + Math.max(0, 345 - x) * 0.7
    box(x, y, 3, 55, '#18182a')
    box(x, y, 3, rand() * 16, '#392441')
    box(x, y - 2, 3, 4 + rand() * 3, '#814055')
    box(x, y - 3, 3, 2, '#ffad59')
    if (rand() < 0.6) box(x, y - 3 - rand() * 4, 1, 5, '#ffb357')
  }
  // The courier
  const ink = '#11172a',
    white = '#fff3ce',
    shade = '#b99799',
    green = '#c0ff71'
  box(379, 78, 3, 14, ink)
  box(377, 75, 7, 6, ink)
  box(378, 76, 5, 4, green)
  box(365, 88, 31, 16, ink)
  box(368, 85, 25, 21, ink)
  box(367, 90, 27, 12, shade)
  box(370, 87, 20, 15, white)
  box(366, 91, 21, 10, ink)
  box(369, 93, 3, 5, green)
  box(380, 93, 3, 5, green)
  box(391, 92, 5, 8, shade)
  box(392, 94, 3, 3, '#715771')
  box(371, 105, 23, 15, ink)
  box(374, 108, 13, 8, white)
  box(386, 108, 5, 8, shade)
  box(371, 117, 8, 5, ink)
  box(384, 117, 9, 5, ink)
  box(370, 104, 22, 4, green)
  box(391, 102, 10, 4, green)
  box(400, 100, 9, 4, green)
  box(407, 103, 8, 3, green)
  for (const [x, y] of [
    [340, 104],
    [246, 82],
    [428, 72],
  ]) {
    for (let i = -8; i <= 8; i++) {
      const w = 5 - Math.floor(Math.abs(i) * 0.6)
      box(x - w, y + i, w, 1, '#ffffaf')
      box(x, y + i, w, 1, '#ffb323')
    }
    box(x + 7, y - 7, 5, 1, white)
    box(x + 9, y - 9, 1, 5, white)
  }
}
