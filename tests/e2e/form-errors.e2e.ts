import { writeFile } from 'node:fs/promises'
import { expect, openDesk, startCampaign, test } from './fixtures'

test('calendar entry form explains bad input next to the field and keeps what you typed', async ({ page }) => {
  await openDesk(page)
  await startCampaign(page, 'The Ember Road')
  await page.getByRole('tab', { name: 'Calendar' }).click()
  await page.getByRole('gridcell').filter({ hasText: '18' }).first().click()
  const panel = page.getByRole('complementary', { name: /^Notes for/ })
  const text = panel.getByLabel('New entry')

  // Blank submit: message, aria-invalid, linked description.
  await panel.getByRole('button', { name: 'Add entry' }).click()
  await expect(text).toHaveAttribute('aria-invalid', 'true')
  await expect(text).toHaveAccessibleDescription(/Write something for this entry/)

  // Too long: explained, not trimmed.
  await text.fill('x'.repeat(503))
  await panel.getByRole('button', { name: 'Add entry' }).click()
  await expect(text).toHaveAccessibleDescription(/3 characters over the 500-character limit/)
  await expect(text).toHaveValue('x'.repeat(503))

  // Fix it, and the entry is added.
  await text.fill('Dentist')
  await panel.getByRole('button', { name: 'Add entry' }).click()
  await expect(panel.getByText('Dentist')).toBeVisible()
  await expect(text).not.toHaveAttribute('aria-invalid', 'true')
})

test('import dialog says what was wrong with a bad paste and a bad file', async ({ page }, testInfo) => {
  await openDesk(page)
  await page.getByRole('button', { name: /^or import a save/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Import a save' })
  const box = dialog.getByRole('textbox', { name: 'Paste a save code' })

  await dialog.getByRole('button', { name: 'Open this code' }).click()
  await expect(box).toHaveAttribute('aria-invalid', 'true')
  await expect(box).toHaveAccessibleDescription(/Paste a save code first/)

  await box.fill('hello there')
  await dialog.getByRole('button', { name: 'Open this code' }).click()
  await expect(box).toHaveAccessibleDescription(/not a save code/)

  const bad = testInfo.outputPath('broken.json')
  await writeFile(bad, '{"half": ')
  await dialog.getByLabel('Save file').setInputFiles(bad)
  await expect(dialog.getByRole('alert')).toContainText('“broken.json”: Not a GerdQuest Calendar save file')
})
