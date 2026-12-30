import { expect, test } from '@playwright/test'
test('keep files offline, forget independently and round-trip progress', async ({
  page,
  context,
}) => {
  page.on('dialog', (dialog) => dialog.accept())
  page.on('pageerror', (error) => console.error(error))
  await page.goto('./')
  await expect(page.locator('#notice')).toContainText('Available offline', {
    timeout: 20000,
  })
  await page
    .locator('#drop input')
    .first()
    .setInputFiles({
      name: 'demo.any',
      mimeType: 'text/plain',
      buffer: Buffer.from('content'),
    })
  await page.click('#remember')
  await expect(page.locator('.summary span')).toContainText('Stored locally')
  await page.click('#options summary')
  await page.getByLabel('Resolution').selectOption('800x600')
  await page.getByLabel('Show FPS').check()
  await page.evaluate(() =>
    history.replaceState(null, '', '?from=legacy#launcher'),
  )
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.summary b')).toHaveText('demo.any')
  await expect(page.locator('.summary span')).toContainText('7 B')
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true)
  await page.click('#options summary')
  await expect(page.getByLabel('Resolution')).toHaveValue('800x600')
  await page.click('#play')
  await expect(page.locator('#fps')).toContainText('FPS')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('status')).toContainText('Moves 1')
  await page.keyboard.press('Shift+Tab')
  await page.click('#exit')
  await page.click('#clear')
  await expect(page.locator('#play')).toBeDisabled()
  await page.click('#saves summary')
  await expect(page.locator('#saved')).toContainText('Signal Run')
  const pending = page.waitForEvent('download')
  await page.click('#export')
  const download = await pending
  const path = test.info().outputPath('game.zip')
  await download.saveAs(path)
  await page.locator('#backup').setInputFiles({
    name: 'invalid.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('oops'),
  })
  await expect(page.locator('#error')).toContainText('Invalid')
  await expect(page.locator('#export')).toBeEnabled()
  await page.click('#erase')
  await expect(page.locator('#export')).toBeDisabled()
  await page.locator('#backup').setInputFiles(path)
  await expect(page.locator('#export')).toBeEnabled()
  await page.reload()
  await expect(page.locator('#play')).toBeDisabled()
  await page
    .locator('#drop input')
    .first()
    .setInputFiles({
      name: 'empty.zip',
      mimeType: 'application/zip',
      buffer: Buffer.alloc(0),
    })
  await page.click('#play')
  await expect(page.getByRole('status')).toContainText('Moves 1')
})
