import { test, expect } from '@playwright/test'
test('the Portarium logo and name share a link to the gallery', async ({ page }) => {
  await page.goto('./')
  const home = page.getByRole('link', { name: 'Portarium', exact: true })
  await expect(home).toHaveAttribute('href', 'https://portarium.github.io/')
  await expect(home.locator('img')).toBeVisible()
})

test('launch, save, resume, restart and exit', async ({ page }) => {
  page.on('pageerror', (error) => console.error(error))
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  const launch = async () => {
    await expect(page.locator('#play')).toBeDisabled()
    await page
      .locator('#drop input')
      .first()
      .setInputFiles({
        name: 'anything.xyz',
        mimeType: 'text/plain',
        buffer: Buffer.from('test'),
      })
    await page.click('#play')
    await expect(page.locator('#canvas')).toBeVisible()
    await expect(page).toHaveTitle('Signal Run — Portarium')
  }
  await page.goto('./')
  if (!process.env.CI) await page.screenshot({ path: 'test-results/home.png' })
  await launch()
  // Pthread builds can set the window title after the first frame.
  await page.evaluate(() => {
    document.title = 'SDL window'
  })
  await expect(page).toHaveTitle('Signal Run — Portarium')
  await page.setViewportSize({ width: 1200, height: 600 })
  await expect(page.locator('#game')).toHaveCSS('width', '1200px')
  await expect(page.locator('#game')).toHaveCSS('height', '600px')
  for (const selector of ['header', 'footer', '.toolbar', '#exit'])
    await expect(page.locator(selector)).toBeHidden()
  const canvas = await page.locator('#canvas').boundingBox()
  expect(canvas!.x * 2 + canvas!.width).toBeCloseTo(1200, 1)
  expect(canvas!.height).toBeCloseTo(600, 1)
  expect(canvas!.width / canvas!.height).toBeCloseTo(400 / 236, 2)
  await page.keyboard.press('ArrowLeft')
  const status = page.getByRole('status')
  await expect(status).toContainText('Moves 1')
  await page.waitForTimeout(200)
  if (!process.env.CI) await page.screenshot({ path: 'test-results/game.png' })
  await page.reload()
  await launch()
  await expect(status).toContainText('Moves 1')
  await page.mouse.move(400, 2)
  await page.click('#reset')
  await expect(page).toHaveTitle('Signal Run — Portarium')
  await expect(status).toContainText('Moves 0')
  await page.keyboard.press('Shift+Tab')
  await page.click('#exit')
  await page.click('#play')
  await expect(status).toBeVisible()
  await page.keyboard.press('Shift+Tab')
  await page.click('#exit')
  await page.click('#clear')
  await expect(page.locator('#play')).toBeDisabled()
})

test('mobile layout and a full run with a folder', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./')
  if (!process.env.CI)
    await page.screenshot({ path: 'test-results/mobile.png' })
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375)
  await page.locator('#drop input').last().setInputFiles('public/licenses')
  await expect(page.locator('.summary b')).toContainText('2')
  await page.click('#play')
  await expect(page.locator('#canvas')).toBeVisible()
  const directions: Record<string, string> = {
    L: 'Left',
    R: 'Right',
    D: 'Down',
    U: 'Up',
  }
  for (const step of 'LLUURRRRRDDDDDLLLL')
    await page.keyboard.press('Arrow' + directions[step])
  await expect(page.getByRole('status')).toContainText('4/4')
})

test('filters both axes, restores the preset and changes layout without restarting', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  await page.click('#options summary')
  const sizes = page.getByLabel('Resolution')
  await sizes.selectOption('1024x768')
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(sizes).toHaveValue('fit')
  await expect(sizes.locator('[value="1024x768"]')).toHaveCount(0)
  await expect(sizes.locator('[value="1280x720"]')).toHaveCount(1)
  await page.setViewportSize({ width: 900, height: 1080 })
  await expect(sizes.locator('[value="1024x768"]')).toHaveCount(0)
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(sizes).toHaveValue('1024x768')
  await page.locator('#drop input').first().setInputFiles('README.md')
  await page.click('#play')
  for (const target of [
    'header',
    '.toolbar',
    '#exit',
    '#notice',
    '#help',
    '#engine',
  ])
    await expect(page.locator(target)).toBeHidden()
  const version = page.locator('#version')
  await expect(version).toBeVisible()
  expect(await page.locator('footer').innerText()).toBe(
    await version.innerText(),
  )
  await expect(page.locator('#canvas')).toHaveCSS('width', '1024px')
  await page.keyboard.press('ArrowLeft')
  await page.setViewportSize({ width: 900, height: 800 })
  await expect(page.locator('#exit')).toBeHidden()
  await expect(page.locator('#game')).toHaveCSS('width', '900px')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(version).toBeVisible()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('status')).toContainText('Moves 1')
  await page.click('#exit')
  await expect(sizes).toHaveValue('1024x768')
})

test('one tap opens the toolbar without triggering its buttons', async ({
  browser,
}) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    await page.goto(new URL('./', test.info().project.use.baseURL).href)
    await page.locator('#drop input').first().setInputFiles('README.md')
    await page.tap('#play')
    await expect(page.locator('#canvas')).toBeVisible()
    await page.touchscreen.tap(30, 20)
    await expect(page.locator('#exit')).toBeVisible()
    await page.tap('#exit')
    await expect(page.locator('header')).toBeVisible()
  } finally {
    await page.close()
  }
})
