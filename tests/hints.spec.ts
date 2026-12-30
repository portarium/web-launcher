import { expect, test } from '@playwright/test'

test('each setting has a description on hover and keyboard focus', async ({
  page,
}) => {
  await page.goto('./')
  await page.click('#options summary')
  const rows = page.locator('#fields .setting')
  await expect(rows).toHaveCount(5)
  for (const row of await rows.all()) {
    const control = row.locator('input,select')
    const name = row.locator('.setting-name')
    await expect(name).toHaveCSS('text-decoration-style', 'dotted')
    await name.hover()
    const tip = row.getByRole('tooltip')
    await expect(tip).toBeVisible()
    await expect(control).toHaveAccessibleDescription(await tip.innerText())
    await control.hover()
    await expect(tip).toBeHidden()
  }
  await page.locator('#options summary').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('tooltip')).toContainText('400 × 236')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await rows.nth(1).hover()
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.getByText('Display', { exact: true }).hover()
  await expect(page.getByRole('tooltip')).toContainText('Stretch')
  await page.mouse.move(0, 0)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
})

test.describe('Russian settings on touch screens', () => {
  test.use({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
    locale: 'ru-RU',
  })
  test('help opens without changing the setting', async ({ page }) => {
    await page.goto('./')
    await page.tap('#options summary')
    const row = page.locator('.setting').nth(1)
    await row.locator('.setting-name').tap()
    const tip = page.getByRole('tooltip')
    await expect(tip).toContainText('сохраняет пропорции')
    await expect(row.locator('select')).toHaveValue('fit')
    const box = await tip.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(375)
    expect(box!.y + box!.height).toBeLessThanOrEqual(812)
    await page.touchscreen.tap(5, 5)
    await expect(tip).toBeHidden()
  })
})
