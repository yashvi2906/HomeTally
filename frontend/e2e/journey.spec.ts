import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { addEntry, expectWalletBalance, fillExpense, openPage, saveButton, uniqueName } from './helpers'

test('a family from empty to reports: every dialog, a cancel, a deposit and a CSV file', async ({ page }) => {
  const family = uniqueName('Journey')
  const main = page.getByRole('main')
  const dialog = page.getByRole('dialog')
  const ravi = 'Ravi · ravi@example.com'

  await page.goto('/')

  // Escape closes a dialog and the focus goes back to what opened it.
  const addFamily = main.getByRole('button', { name: 'Add family' })
  await addFamily.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Family name')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(addFamily).toBeFocused()

  // Spaces alone are not a name. A click beside the dialog keeps what was typed.
  await addFamily.click()
  await page.getByLabel('Family name').fill('   ')
  await page.mouse.click(5, 5)
  await expect(page.getByLabel('Family name')).toHaveValue('   ')
  await saveButton(page, 'Add family').click()
  await expect(dialog.getByRole('alert')).toContainText('Family name is empty.')
  await page.getByLabel('Family name').fill(family)
  await saveButton(page, 'Add family').click()
  await page.getByRole('button', { name: family }).click()

  await openPage(page, 'Members')
  await main.getByRole('button', { name: 'Add members' }).click()
  await page.getByLabel('Member 1 name').fill('Asha')
  await page.getByLabel('Member 1 email').fill('asha@example.com')
  await dialog.getByRole('button', { name: 'Another member' }).click()
  await page.getByLabel('Member 2 name').fill('Ravi')
  await page.getByLabel('Member 2 email').fill('ravi@example.com')
  await saveButton(page, 'Add members').click()
  await expect(main.getByRole('listitem').filter({ hasText: 'Asha' })).toContainText('asha@example.com')

  await openPage(page, 'Accounts')
  await main.getByRole('button', { name: 'Add account' }).click()
  await page.getByLabel('Account name').fill('Wallet')
  await page.getByRole('combobox', { name: 'Type' }).selectOption('CASH')
  await page.getByLabel('Opening balance').fill('1000')
  await page.getByRole('combobox', { name: 'Responsible member' }).selectOption({ label: 'Asha · asha@example.com' })
  await saveButton(page, 'Add account').click()
  await expectWalletBalance(page, '₹1,000')

  await openPage(page, 'Transactions')
  await addEntry(page)
  await fillExpense(page, '100')
  await saveButton(page, 'Add entry').click()
  const entry = main.getByRole('row').filter({ hasText: 'Asha' })
  await expect(entry).toContainText('−₹100')
  await expect(entry).not.toContainText('Cancelled')
  await addEntry(page)
  await fillExpense(page, '40', ravi)
  await saveButton(page, 'Add entry').click()
  await expect(main.getByRole('row').filter({ hasText: 'Groceries' })).toHaveCount(2)
  await expectWalletBalance(page, '₹860')

  // Search, then a search without hits.
  await openPage(page, 'Transactions')
  await page.getByRole('searchbox').fill('ravi')
  await expect(main.getByRole('row').filter({ hasText: 'Groceries' })).toHaveCount(1)
  await page.getByRole('searchbox').fill('no such thing')
  await expect(main).toContainText('matches “no such thing”')
  await page.getByRole('searchbox').fill('')

  // Another month shows its own entries only.
  await page.getByRole('group', { name: 'Month' }).getByRole('button', { name: /^Nov/ }).click()
  await expect(main).toContainText('Nothing is recorded for November')
  await page.getByRole('group', { name: 'Month' }).getByRole('button', { name: /^Dec/ }).click()

  // Saying no to the confirmation cancels nothing.
  page.once('dialog', confirm => confirm.dismiss())
  await entry.getByRole('button', { name: 'Cancel' }).click()
  await expect(entry).not.toContainText('Cancelled')
  page.once('dialog', confirm => confirm.accept())
  await entry.getByRole('button', { name: 'Cancel' }).click()
  await expect(entry).toContainText('Cancelled')
  await expect(entry.getByRole('button', { name: 'Cancel' })).toHaveCount(0)
  await expectWalletBalance(page, '₹960')

  await openPage(page, 'Fixed deposits')
  await main.getByRole('button', { name: 'Add deposit' }).click()
  await page.getByLabel('Bank').fill('State Bank')
  await page.getByLabel('Principal').fill('50000')
  await page.getByLabel('Annual rate (%)').fill('7.1')
  await page.getByLabel('Start date').fill('2026-03-14')
  await page.getByLabel('Maturity date').fill('2027-03-14')
  // While it saves, neither Escape nor the close button closes the dialog.
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('**/deposits', async route => {
    if (route.request().method() === 'POST') await held
    await route.continue()
  })
  await saveButton(page, 'Add deposit').click()
  await expect(saveButton(page, 'Saving…')).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  release()
  await expect(dialog).toBeHidden()
  const deposit = main.getByRole('row').filter({ hasText: 'State Bank' })
  await expect(deposit).toContainText('₹50,000')
  await expect(deposit).toContainText('14 Mar 2027')
  await expect(main).toContainText('Maturity amounts are estimates')

  await openPage(page, 'Reports')
  const spending = main.locator('.bar-row').filter({ hasText: 'Spending' })
  await expect(spending).toContainText('₹40')
  await main.getByRole('combobox', { name: 'Member' }).selectOption({ label: 'Asha · asha@example.com' })
  await main.getByRole('button', { name: 'Apply filters' }).click()
  // Asha's only entry is cancelled, Ravi's is not hers.
  await expect(main).toContainText('No income or spending in this range.')
  await main.getByRole('combobox', { name: 'Member' }).selectOption({ label: ravi })
  await main.getByRole('button', { name: 'Apply filters' }).click()
  await expect(spending).toContainText('₹40')
  const download = page.waitForEvent('download')
  await main.getByRole('link', { name: 'Export CSV' }).click()
  const csv = await readFile(await (await download).path(), 'utf8')
  expect(csv).toContain('Groceries,Expense,40.00,,Ravi,Posted')
  expect(csv).not.toContain('Asha')

  // A range the wrong way round shows the server's words.
  await main.getByLabel('From').fill('2026-12-31')
  await main.getByLabel('To').fill('2026-01-01')
  await main.getByRole('button', { name: 'Apply filters' }).click()
  await expect(main.getByRole('alert')).toContainText('Start date must precede end date')
})
