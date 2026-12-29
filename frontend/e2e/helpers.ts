import { expect, type Page } from '@playwright/test'

export const uniqueName = (prefix: string) => `${prefix} ${crypto.randomUUID().slice(0, 8)}`

/** One of the pages in the header. */
export const openPage = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()

/** The header's button. The dialog's save button has the same words. */
export const addEntry = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Add entry' }).click()

/** The save button of the open dialog, which names its action. */
export const saveButton = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name })

/** Fill the open entry dialog with an expense from the Wallet account. */
export async function fillExpense(page: Page, amount: string, member = 'Asha · asha@example.com') {
  await page.getByLabel('Description').fill('Groceries')
  await page.getByLabel('Amount').fill(amount)
  await page.getByRole('combobox', { name: 'Account' }).selectOption({ label: 'Wallet (Cash)' })
  await page.getByRole('combobox', { name: 'Made by' }).selectOption({ label: member })
}

/** The Accounts page opens on the first account and says what it holds. */
export async function expectWalletBalance(page: Page, amount: string) {
  await openPage(page, 'Accounts')
  // The sentence ends there or goes on after a comma; paise would make it a different amount.
  await expect(page.getByRole('heading', { level: 1 })).toContainText(new RegExp(`Wallet now holds ${amount}(,|\\.(?!\\d))`))
}
