// Faults the final review found: late replies, failed loads, dates, focus.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { addEntry, fillExpense, openPage, saveButton, uniqueName } from './helpers'

const NO_REPLY = 'No reply from the server. Check that HomeTally is running, then try again.'
const TODAY = '2026-12-28'

/** A family with a member and a Wallet of 1000, made through the API. */
async function makeFamily(request: APIRequestContext, { account = true } = {}) {
  const post = async (path: string, data: object) => {
    const reply = await request.post('/api/v1' + path, { data })
    expect(reply.ok(), path).toBe(true)
    return reply.json()
  }
  const name = uniqueName('Fault')
  const path = '/groups/' + (await post('/groups', { name })).id
  const [member] = await post(path + '/members', { members: [{ name: 'Asha', email: 'asha@example.com' }] })
  const wallet = account ? await post(path + '/accounts', { name: 'Wallet', kind: 'CASH', opening: '1000', opening_date: '2026-01-01', holder_member_id: member.id }) : undefined
  const entry = (description: string, more: object = {}) => post(path + '/transactions',
    { id: crypto.randomUUID(), kind: 'Expense', amount: '10', account_id: wallet.id, description, date: '2026-12-02', ...more })
  return { name, path, post, wallet, member, entry }
}

async function open(page: Page, name: string) {
  await page.clock.setFixedTime(new Date(TODAY + 'T12:00:00'))
  await page.goto('/')
  await page.getByRole('button', { name }).click()
}

const held = () => {
  let release = () => {}
  const promise = new Promise<void>(resolve => { release = resolve })
  return { promise, release }
}

test('a late cancel reply never shows one family under another', async ({ page, request }) => {
  const alpha = await makeFamily(request)
  await alpha.entry('ALPHA groceries')
  const beta = await makeFamily(request)
  await beta.entry('BETA rent')
  const cancel = held()
  await page.route('**/cancel', async route => { await cancel.promise; await route.continue() })
  await open(page, alpha.name)
  await openPage(page, 'Transactions')
  page.once('dialog', confirm => confirm.accept())
  await page.getByRole('button', { name: 'Cancel ALPHA groceries' }).click()
  await page.getByRole('button', { name: `${alpha.name}, all families` }).click()
  await page.getByRole('button', { name: beta.name }).click()
  await openPage(page, 'Transactions')
  await expect(page.getByRole('row').filter({ hasText: 'BETA rent' })).toBeVisible()

  const reloaded = Promise.all(['accounts', 'transactions', 'deposits', 'summary', 'members'].map(list =>
    page.waitForResponse(reply => reply.url().endsWith('/' + list) && reply.request().method() === 'GET')))
  cancel.release()
  await reloaded
  await page.waitForTimeout(300) // the replies still have to reach the screen
  await expect(page.getByRole('row').filter({ hasText: 'ALPHA' })).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'BETA rent' })).toBeVisible()
})

test('a family that failed to load can always be tried again', async ({ page, request }) => {
  const family = await makeFamily(request)
  await page.route('**/accounts', route => route.abort())
  await open(page, family.name)
  const retry = page.getByRole('button', { name: 'Try again' })
  await expect(retry).toBeVisible()
  await openPage(page, 'Transactions')
  await expect(retry).toBeVisible()
  await addEntry(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await page.unroute('**/accounts')
  await retry.click()
  await expect(page.getByRole('heading', { name: 'Transactions' })).toBeVisible()
})

test('a server that is switched off is not blamed on what was typed', async ({ page }) => {
  // Vite's proxy answers like this when nothing listens behind it.
  await page.route('**/api/v1/groups', route => route.fulfill({ status: 502, body: '' }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText(NO_REPLY)
})

test('the date fields stop where the server does', async ({ page, request }) => {
  await open(page, (await makeFamily(request)).name)
  const range = async (label: string, min: string, max: string) => {
    await expect(page.getByLabel(label)).toHaveAttribute('min', min)
    await expect(page.getByLabel(label)).toHaveAttribute('max', max)
  }
  const close = () => page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await addEntry(page)
  await range('Date', '1900-01-01', TODAY)
  await expect(page.getByLabel('Description')).toHaveAttribute('maxlength', '250')
  await close()
  await openPage(page, 'Accounts')
  await page.getByRole('main').getByRole('button', { name: 'Add account' }).click()
  await range('Opening date', '1900-01-01', TODAY)
  await close()
  await openPage(page, 'Fixed deposits')
  await page.getByRole('main').getByRole('button', { name: 'Add deposit' }).click()
  await range('Start date', '1900-01-01', '2100-12-31')
  await range('Maturity date', '1900-01-01', '2100-12-31')
})

test('the sentence and the statement change together, and the saved month is shown', async ({ page, request }) => {
  const family = await makeFamily(request)
  await open(page, family.name)
  const sentence = page.getByRole('heading', { level: 1 })
  await expect(sentence).toHaveText('Nothing is recorded for December yet.')
  const summary = held()
  await page.route('**/months/2026-12', async route => { await summary.promise; await route.continue() })
  await addEntry(page)
  await fillExpense(page, '100')
  const statement = page.waitForResponse('**/statement?month=2026-12')
  await saveButton(page, 'Add entry').click()
  await (await statement).finished()
  await page.waitForTimeout(300)
  await expect(page.getByRole('row').filter({ hasText: 'Groceries' })).toHaveCount(0)
  summary.release()
  await expect(sentence).toContainText('₹100 went out')
  await expect(page.getByRole('row').filter({ hasText: 'Groceries' })).toHaveCount(1)

  await addEntry(page)
  await fillExpense(page, '5')
  await page.getByLabel('Date').fill('2026-11-15')
  await saveButton(page, 'Add entry').click()
  await expect(page.getByRole('button', { name: 'Nov', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(sentence).toContainText('In November')
})

test('a form closed after a refused save takes its message with it', async ({ page, request }) => {
  await open(page, (await makeFamily(request)).name)
  await page.route('**/transactions', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 400, json: { detail: 'Refused for the test.' } }) : route.continue())
  await addEntry(page)
  await fillExpense(page, '100')
  await saveButton(page, 'Add entry').click()
  await expect(page.getByRole('alert')).toHaveText('Refused for the test.')
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('the keyboard keeps its place after Cancel, an account choice and the first account', async ({ page, request }) => {
  const family = await makeFamily(request, { account: false })
  await open(page, family.name)
  await page.getByRole('main').getByRole('button', { name: 'Add account' }).focus()
  await page.keyboard.press('Enter')
  await page.getByLabel('Account name').fill('Wallet')
  await page.getByRole('combobox', { name: 'Type' }).selectOption('CASH')
  await page.getByRole('combobox', { name: 'Responsible member' }).selectOption({ label: 'Asha · asha@example.com' })
  await page.getByLabel('Opening balance').fill('1000')
  await saveButton(page, 'Add account').click()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()

  const row = page.getByRole('button', { name: /^Wallet/ })
  await row.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Accounts and deposits' })).toBeVisible()
  await expect(row).toBeFocused()

  await addEntry(page)
  await fillExpense(page, '10')
  await saveButton(page, 'Add entry').click()
  await openPage(page, 'Transactions')
  page.once('dialog', confirm => confirm.accept())
  await page.getByRole('button', { name: 'Cancel Groceries' }).focus()
  await page.keyboard.press('Enter')
  const cancelled = page.getByRole('row').filter({ hasText: 'Groceries' })
  await expect(cancelled).toContainText('Cancelled')
  await expect(cancelled).toBeFocused()
})

test('entries without a category or member read as in the statement', async ({ page, request }) => {
  const family = await makeFamily(request)
  await family.entry('No words')
  await family.entry('Gift', { kind: 'Income' })
  await open(page, family.name)
  await openPage(page, 'Transactions')
  await expect(page.getByRole('row').filter({ hasText: 'No words' })).toContainText(/Family\s*Uncategorized/)
  await expect(page.getByRole('row').filter({ hasText: 'Gift' })).toContainText(/Family\s*Income/)
})

test('the picked month stays in view when the window narrows', async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await open(page, (await makeFamily(request)).name)
  const picked = page.locator('.month-row [aria-pressed="true"]')
  await expect(picked).toBeInViewport()
  await page.setViewportSize({ width: 320, height: 700 })
  await expect(picked).toBeInViewport({ ratio: 1 })
})
