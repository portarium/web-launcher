import { test, expect } from '@playwright/test'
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
  }
  await page.goto('./')
  if (!process.env.CI) await page.screenshot({ path: 'test-results/home.png' })
  await launch()
  await page.setViewportSize({width:1200,height:600})
  const frame=await page.locator('#game').boundingBox()
  const canvas=await page.locator('#canvas').boundingBox()
  expect(canvas!.x).toBeCloseTo(frame!.x+1,1)
  expect(canvas!.width).toBeCloseTo(frame!.width-2,1)
  expect(canvas!.width/canvas!.height).toBeCloseTo(400/236,2)
  await page.keyboard.press('ArrowLeft')
  const status = page.getByRole('status')
  await expect(status).toContainText('Moves 1')
  await page.waitForTimeout(200)
  if (!process.env.CI) await page.screenshot({ path: 'test-results/game.png' })
  await page.reload()
  await launch()
  await expect(status).toContainText('Moves 1')
  await page.click('#reset')
  await expect(status).toContainText('Moves 0')
  await page.click('#exit')
  await page.click('#play')
  await expect(status).toBeVisible()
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
