import { execFileSync } from 'node:child_process'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import type { Account, Deposit, MonthSummary, Statement, Summary } from '../src/api'
import { rupees } from '../src/format'

const PYTHON = process.platform === 'win32' ? '..\\.venv\\Scripts\\python.exe' : '../.venv/bin/python'
const TODAY = new Date('2026-12-28T12:00:00')
const FIRST_SENTENCE = 'In December ₹1,42,000 came in, ₹84,500 went out, and the family kept ₹57,500.'

/** The Mehra family of the design, added to the test API through the web server's proxy. */
const seedMehra = (baseURL: string) => execFileSync(PYTHON, ['../backend/tests/mehra_family.py', baseURL], { encoding: 'utf8' }).trim()

/** A family with one bank account and the given December entries. */
async function seedFamily(request: APIRequestContext, entries: [kind: 'Income' | 'Expense', amount: string][]) {
  const post = async (path: string, data: object) => (await request.post('/api/v1' + path, { data })).json()
  const { id } = await post('/groups', { name: 'Small family' })
  const account = await post(`/groups/${id}/accounts`, { name: 'Wallet', kind: 'CASH', opening: '100000', opening_date: '2026-11-30' })
  for (const [kind, amount] of entries) {
    await post(`/groups/${id}/transactions`, { id: crypto.randomUUID(), kind, amount, account_id: account.id, description: kind, date: '2026-12-02' })
  }
  return id as string
}

/** Every run adds another family to the database, so the list is cut to the one under test. */
async function openFamily(page: Page, id: string) {
  await page.clock.setFixedTime(TODAY)
  await page.route('**/api/v1/groups', route => route.fulfill({ json: [{ id, name: 'Under test' }] }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Under test' }).click()
}

const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name, exact: true }).first()

test('the overview of December', async ({ page, baseURL }) => {
  await openFamily(page, seedMehra(baseURL!))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(FIRST_SENTENCE)
  await expect(page.getByRole('button', { name: /Kept/ })).toContainText('40.5%')
  await expect(page.getByRole('heading', { name: 'Where the ₹10,45,100 sits', exact: true })).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(7)
  await expect(page.locator('tbody tr').last()).toContainText('₹5,45,100')
  await expect(page.locator('tbody tr', { hasText: 'Cash withdrawal' })).toContainText('moved ₹10,000')
  await expect(page.getByRole('button', { name: 'All 19 December entries' })).toBeVisible()
})

test('every amount on the overview is the one the API gives', async ({ page, request, baseURL }) => {
  const id = seedMehra(baseURL!)
  const get = async <T>(path: string): Promise<T> => (await request.get(`/api/v1/groups/${id}${path}`)).json()
  const month = await get<MonthSummary>('/months/2026-12')
  const statement = await get<Statement>('/statement?month=2026-12')
  const accounts = await get<Account[]>('/accounts')
  const deposits = await get<Deposit[]>('/deposits')
  const summary = await get<Summary>('/summary')
  await openFamily(page, id)

  await expect(page.locator('.pie-row .pie-amount')).toHaveText([month.kept, ...month.categories.map(item => item.amount)].map(rupees))
  await expect(page.locator('.ov-accounts .amount')).toHaveText([...accounts.map(item => item.balance), ...deposits.map(item => item.principal)].map(rupees))
  await expect(page.locator('.ov-family-total .amount')).toHaveText(rupees(summary.assets))
  const shown = statement.rows.slice(-6)
  await expect(page.locator('tbody .ov-balance, tbody tr:first-child .ov-num'))
    .toHaveText([statement.rows.at(-7)!.balance, ...shown.map(row => row.balance)].map(rupees))
  await expect(page.locator('tfoot .ov-num')).toHaveText([statement.total_out, statement.total_in, statement.closing].map(rupees))
})

test('the pie shows the entries of a slice, and turning it picks nothing', async ({ page, baseURL }) => {
  await openFamily(page, seedMehra(baseURL!))
  const groceries = page.getByRole('button', { name: /Groceries 10\.5%/ })
  await groceries.click()
  await expect(groceries).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.pie-detail')).toContainText('4 entries: Monthly ration ₹6,480')
  await expect(page.locator('.pie-detail')).toContainText('Weekly groceries ₹2,140')

  const pie = page.locator('.pie-figure svg')
  await pie.scrollIntoViewIfNeeded()
  const shapes = () => pie.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d')).join())
  const before = await shapes()
  const box = (await pie.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect.poll(shapes).not.toBe(before)
  await expect(groceries).toHaveAttribute('aria-pressed', 'true')
})

test('an account page, this month and the month before', async ({ page, baseURL }) => {
  await openFamily(page, seedMehra(baseURL!))
  await page.getByRole('button', { name: /^Salary account/ }).click()
  const sentence = page.getByRole('heading', { level: 1 })
  await expect(sentence).toHaveText('Salary account now holds ₹1,86,400, up ₹39,660 since 1 December.')
  await expect(page.getByText('Bank account, held by Vikram')).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(9) // brought forward and 8 entries
  await expect(page.locator('tbody tr', { hasText: 'Cash withdrawal' })).toContainText('Transfer to Household cash')

  await page.getByRole('button', { name: 'Nov', exact: true }).click()
  await expect(sentence).toHaveText('Salary account held ₹1,46,740 at the end of November.')
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await page.getByRole('button', { name: 'Oct', exact: true }).click()
  await expect(sentence).toHaveText('Salary account was not open yet in October.')
  await expect(page.getByRole('table')).toHaveCount(0)

  await tab(page, 'Overview').click()
  await expect(page.getByRole('heading', { name: 'Where the ₹10,45,100 sits today' })).toBeVisible()
})

test('picking another account keeps the focus on its row', async ({ page, baseURL }) => {
  await openFamily(page, seedMehra(baseURL!))
  await tab(page, 'Accounts').click()
  const joint = page.getByRole('button', { name: /^Joint savings/ })
  await joint.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Joint savings now holds ₹3,42,150')
  await expect(joint).toBeFocused()
})

test('a late answer for another month does not replace the chosen one', async ({ page, baseURL }) => {
  await openFamily(page, seedMehra(baseURL!))
  const sentence = page.getByRole('heading', { level: 1 })
  await expect(sentence).toHaveText(FIRST_SENTENCE)
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('**/months/2026-11', async route => { await held; await route.continue() })
  await page.getByRole('button', { name: 'Nov', exact: true }).click()
  await page.getByRole('button', { name: 'Dec', exact: true }).click()
  const late = page.waitForResponse('**/months/2026-11')
  release()
  await (await late).finished()
  await expect(sentence).toHaveText(FIRST_SENTENCE)
})

test('a month with nothing recorded has no pie', async ({ page, request }) => {
  await openFamily(page, await seedFamily(request, []))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nothing is recorded for December yet.')
  await expect(page.locator('.pie')).toHaveCount(0)
})

test('spending more than came in, and exactly as much, have no Kept', async ({ page, request }) => {
  await openFamily(page, await seedFamily(request, [['Income', '40000'], ['Expense', '52000']]))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In December ₹40,000 came in and ₹52,000 went out, ₹12,000 more than came in.')
  await expect(page.getByRole('heading', { name: 'Where the ₹52,000 of spending went' })).toBeVisible()
  await expect(page.locator('.pie-row')).toHaveCount(1)
  await expect(page.locator('.pie-row')).not.toContainText('Kept')

  await page.unrouteAll()
  await openFamily(page, await seedFamily(request, [['Income', '40000'], ['Expense', '40000']]))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In December ₹40,000 came in and all of it went out.')
  await expect(page.locator('.pie-row')).not.toContainText('Kept')
})

test('a failed load offers Try again and keeps what was loaded', async ({ page, baseURL }) => {
  await openFamily(page, seedMehra(baseURL!))
  const sentence = page.getByRole('heading', { level: 1 })
  await expect(sentence).toHaveText(FIRST_SENTENCE)

  await page.route('**/months/2026-11', route => route.fulfill({ status: 500, json: { detail: 'The month could not be read.' } }))
  await page.getByRole('button', { name: 'Nov', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('The month could not be read.')
  await expect(sentence).toHaveText(FIRST_SENTENCE)

  await page.unroute('**/months/2026-11')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(sentence).toHaveText('No money came in or went out in November yet.')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a family without accounts is told what to do first', async ({ page, request }) => {
  const { id } = await (await request.post('/api/v1/groups', { data: { name: 'New' } })).json()
  await openFamily(page, id)
  await expect(page.getByText('Add your first bank or cash account.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add account' })).toBeVisible()
})

for (const width of [320, 390, 768, 1280]) {
  test(`nothing scrolls sideways at ${width} wide`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 800 })
    await openFamily(page, seedMehra(baseURL!))
    const fits = () => page.evaluate(() => {
      const boxes = [document.documentElement, ...document.querySelectorAll('.ov-table')]
      return boxes.every(box => box.scrollWidth <= box.clientWidth)
    })
    await expect(page.locator('tfoot, .ov-lines .ov-sum').first()).toBeVisible()
    expect(await fits()).toBe(true)
    await expect(page.getByRole('table')).toHaveCount(width < 768 ? 0 : 1)

    await page.getByRole('button', { name: /^Salary account/ }).click()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('₹1,86,400')
    await expect(page.locator('tfoot, .ov-lines .ov-sum').first()).toBeVisible()
    expect(await fits()).toBe(true)
  })
}
