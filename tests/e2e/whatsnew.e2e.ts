import { readFileSync } from 'node:fs'
import { expect, openDesk, test } from './fixtures'

// What's new: its own modal, opened from the token menu, showing the version.
const version = (JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version

test('What’s new opens from the token menu, shows the version, and clears the new-updates dot', async ({ page }) => {
  await openDesk(page)
  const token = page.getByRole('button', { name: /^Your token: / })
  await expect(token).toHaveAccessibleName(/new updates/)
  await expect(token.locator('.news-dot')).toBeVisible()

  await token.click()
  const item = page.getByRole('menuitem', { name: /^What’s new/ })
  await expect(item).toContainText(`Version ${version}`)
  await expect(item).toContainText('New')
  await item.click()

  const dialog = page.getByRole('dialog', { name: 'What’s new' })
  await expect(dialog).toContainText(`GerdQuest Calendar v${version}`)
  await expect(dialog.locator('.release.latest')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(token).toBeFocused()

  await expect(token.locator('.news-dot')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Your token: / }).locator('.news-dot')).toHaveCount(0)
})
