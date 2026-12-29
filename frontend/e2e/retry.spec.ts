import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { addEntry, expectWalletBalance, fillExpense, openPage, saveButton, uniqueName } from './helpers'

const CONFLICT = 'This entry was already saved with different details. Check the list before saving again.'
const NO_REPLY = 'No reply from the server. Check that HomeTally is running, then try again.'

/** Make a family with a cash account of 1000 through the API, then open its transactions. */
async function openNewFamily(page: Page, request: APIRequestContext) {
  const post = async (path: string, data: object) => {
    const reply = await request.post('/api/v1' + path, { data })
    expect(reply.ok(), path).toBe(true)
    return reply.json()
  }
  const get = async (path: string) => (await request.get('/api/v1' + path)).json()
  const name = uniqueName('Retry')
  const family = '/groups/' + (await post('/groups', { name })).id
  const [member] = await post(family + '/members', { members: [{ name: 'Asha', email: 'asha@example.com' }] })
  await post(family + '/accounts', { name: 'Wallet', kind: 'CASH', opening: '1000', opening_date: '2026-01-01', holder_member_id: member.id })

  await page.goto('/')
  await page.getByRole('button', { name }).click()
  await openPage(page, 'Transactions')
  await addEntry(page)
  return {
    /** What the database holds, not what the screen shows. */
    stored: async () => ({
      entries: (await get(family + '/transactions')).length,
      balance: (await get(family + '/accounts'))[0].balance,
    }),
  }
}

/** The next save reaches the server, but its reply never reaches the page. */
async function loseNextReply(page: Page) {
  await page.route('**/transactions', async route => {
    expect((await route.fetch()).status()).toBe(201)
    await route.abort()
  }, { times: 1 })
}

/** The next reload of the screen fails. It starts with the list of families. */
async function failNextReload(page: Page) {
  await page.route('**/api/v1/groups', route => route.abort(), { times: 1 })
}

const screen = (page: Page) => ({
  dialog: page.getByRole('heading', { name: 'Add entry' }),
  save: saveButton(page, 'Add entry'),
  alert: page.getByRole('alert'),
  rows: page.getByRole('row').filter({ hasText: 'Groceries' }),
})

test('pressing Save again after a lost reply posts the entry once', async ({ page, request }) => {
  const { dialog, save, alert, rows } = screen(page)
  const { stored } = await openNewFamily(page, request)
  await fillExpense(page, '100')
  await loseNextReply(page)
  await save.click()
  await expect(alert).toHaveText(NO_REPLY)

  await save.click()
  await expect(dialog).toBeHidden()
  expect.soft(await stored()).toEqual({ entries: 1, balance: '900.00' })
  await expect.soft(rows).toHaveCount(1)
  await expectWalletBalance(page, '₹900')
})

test('changed details after a lost reply are refused, then can be added as a second entry', async ({ page, request }) => {
  const { dialog, save, alert, rows } = screen(page)
  const { stored } = await openNewFamily(page, request)
  await fillExpense(page, '100')
  await loseNextReply(page)
  await save.click()
  await expect(alert).toHaveText(NO_REPLY)

  // While the list cannot be shown, the form keeps its ID, so Save cannot add a second entry.
  await page.getByLabel('Amount').fill('150')
  await failNextReload(page)
  await save.click()
  await expect(alert).toHaveText(CONFLICT + ' The list could not be reloaded.')

  await save.click()
  await expect(alert).toHaveText(CONFLICT + ' Saving again adds a second entry.')
  await expect(dialog).toBeVisible()
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('₹100')
  expect(await stored()).toEqual({ entries: 1, balance: '900.00' })

  // The first entry is on screen now, so saving again means a second one.
  await save.click()
  await expect(dialog).toBeHidden()
  await expect(rows).toHaveCount(2)
  expect(await stored()).toEqual({ entries: 2, balance: '750.00' })
})

test('a reload that fails after a save does not look like a failed save', async ({ page, request }) => {
  const { dialog, save, alert, rows } = screen(page)
  const { stored } = await openNewFamily(page, request)
  await fillExpense(page, '100')
  await failNextReload(page)
  await save.click()
  await expect(dialog).toBeHidden()
  await expect(alert).toContainText('Saved, but the screen could not be updated.')
  expect(await stored()).toEqual({ entries: 1, balance: '900.00' })

  // The next entry is a new one with its own ID.
  await addEntry(page)
  await expect(alert).toBeHidden()
  await fillExpense(page, '50')
  await save.click()
  await expect(dialog).toBeHidden()
  await expect(rows).toHaveCount(2)
  expect(await stored()).toEqual({ entries: 2, balance: '850.00' })
})
