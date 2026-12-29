import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { uniqueName } from './helpers'

const PHONE = { width: 390, height: 600 }
let outside: string[] = []

test.beforeEach(({ page }) => {
  outside = []
  page.on('request', request => {
    if (!request.url().startsWith('data:') && new URL(request.url()).hostname !== '127.0.0.1') outside.push(request.url())
  })
})
test.afterEach(() => { expect(outside, 'requests leaving this PC').toEqual([]) })

async function openFamily(page: Page, request: APIRequestContext) {
  const name = uniqueName('Shell')
  await request.post('/api/v1/groups', { data: { name } })
  await page.goto('/')
  await page.getByRole('button', { name }).click()
  await expect(page.getByRole('button', { name: `${name}, all families` })).toBeVisible()
  return name
}

const appearance = (page: Page) => page.getByRole('button', { name: 'Appearance', exact: true })
const panel = (page: Page) => page.getByRole('group', { name: 'Appearance' })
const look = (page: Page) => page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.colour])
const months = (page: Page) => page.getByRole('group', { name: 'Month' }).locator('button[aria-pressed]')
/** A press on the page beside the sheet, where nothing takes focus. */
const pressBarePage = (page: Page) => page.mouse.click(8, page.viewportSize()!.height / 2)

test('Dark and Blue survive a reload and are set before the first paint', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await appearance(page).click()
  await panel(page).getByRole('button', { name: 'Dark' }).click()
  await panel(page).getByRole('button', { name: 'Blue' }).click()
  await page.reload()
  await expect(appearance(page)).toBeVisible()
  expect(await look(page)).toEqual(['dark', 'blue'])
  // With the app's own script blocked, only the script in the head can have set them.
  await page.route(/\/src\/main\.tsx/, route => route.abort())
  await page.reload()
  expect(await look(page)).toEqual(['dark', 'blue'])
  await expect(page.locator('#root')).toBeEmpty()
})

test('the mode follows the device until one is picked', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expect(appearance(page)).toBeVisible()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await appearance(page).click()
  await panel(page).getByRole('button', { name: 'Light' }).click()
  await page.emulateMedia({ colorScheme: 'light' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.reload()
  await expect(appearance(page)).toBeVisible()
  expect((await look(page))[0]).toBe('light')
})

test('a device change made while the app was starting is not missed', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  // The head script and the first render still read light; the change then reaches no listener.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    let reads = 0
    window.matchMedia = query => query.includes('color-scheme') && ++reads <= 2 ? { matches: false, media: query } as MediaQueryList : real(query)
  })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('the Appearance menu closes on Escape, a press outside and lost focus', async ({ page, request }) => {
  await openFamily(page, request)
  await appearance(page).click()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toBeHidden()
  await expect(appearance(page)).toBeFocused()

  await appearance(page).click()
  await pressBarePage(page)
  await expect(panel(page)).toBeHidden()
  await expect(appearance(page)).toBeFocused()

  await appearance(page).click()
  const elsewhere = page.getByRole('button', { name: 'Add entry' }).first()
  await elsewhere.focus()
  await expect(panel(page)).toBeHidden()
  await expect(elsewhere).toBeFocused()
})

test('the family name goes to the families, where another one can be added', async ({ page, request }) => {
  const first = await openFamily(page, request)
  await page.getByRole('button', { name: `${first}, all families` }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Add family' }).click()
  const second = uniqueName('Second')
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Family name').fill(second)
  await dialog.getByRole('button', { name: 'Add family' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: second })).toBeVisible()
  await expect(page.getByRole('button', { name: first })).toBeVisible()
})

test('Earlier and Later move six months, and other years are named', async ({ page, request }) => {
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'))
  await openFamily(page, request)
  const now = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const half = ['Jan 26', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
  const earlier = page.getByRole('button', { name: 'Earlier months' })
  const later = page.getByRole('button', { name: 'Later months' })
  await expect(months(page)).toHaveText(now)
  await expect(later).toHaveCount(0)
  await earlier.click()
  await expect(months(page)).toHaveText(half)
  await earlier.click()
  await expect(months(page)).toHaveText(['Jul 25', 'Aug 25', 'Sep 25', 'Oct 25', 'Nov 25', 'Dec 25'])
  await later.click()
  await expect(months(page)).toHaveText(half)
  await later.click()
  await expect(months(page)).toHaveText(now)
  await expect(later).toHaveCount(0)
})

test('after midnight at a month end the tabs follow the new month', async ({ page, request }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T23:59:00'))
  await openFamily(page, request)
  await expect(months(page).last()).toHaveText('Dec')
  await page.clock.setFixedTime(new Date('2027-01-01T00:01:00'))
  // Any change of page draws the tabs again.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Accounts' }).click()
  await expect(months(page)).toHaveText(['Aug 26', 'Sep 26', 'Oct 26', 'Nov 26', 'Dec 26', 'Jan 27'])
  await expect(page.getByRole('button', { name: 'Later months' })).toHaveCount(0)
})

test('on a phone More leads to the other pages and the bar covers nothing', async ({ page, request }) => {
  await page.setViewportSize(PHONE)
  const family = await openFamily(page, request)
  // The tabs scroll, and they start with the current month in view.
  await expect(page.getByRole('group', { name: 'Month' }).locator('[aria-pressed="true"]')).toBeInViewport({ ratio: 0.99 })
  const bar = page.getByRole('navigation', { name: 'Main' })
  const more = bar.getByRole('button', { name: 'More' })
  const menu = page.getByRole('group', { name: 'More' })
  const clear = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const gap = await page.evaluate(() => document.querySelector('.shell-bar')!.getBoundingClientRect().top - document.querySelector('main')!.getBoundingClientRect().bottom)
    expect(gap, 'room between the end of the page and the bar').toBeGreaterThanOrEqual(-0.5)
  }

  await more.click()
  await expect(menu.getByRole('button')).toHaveText(['Fixed deposits', 'Members', 'Families'])
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(more).toBeFocused()

  await more.click()
  await pressBarePage(page)
  await expect(menu).toBeHidden()

  await more.click()
  await appearance(page).focus()
  await expect(menu).toBeHidden()

  await more.click()
  await menu.getByRole('button', { name: 'Fixed deposits' }).click()
  await expect(page.getByRole('button', { name: 'Add deposit' }).first()).toBeVisible()
  await clear()
  await more.click()
  await menu.getByRole('button', { name: 'Members' }).click()
  await expect(page.getByRole('button', { name: 'Add members' }).first()).toBeVisible()
  await clear()
  await more.click()
  await menu.getByRole('button', { name: 'Families' }).click()
  await expect(page.getByRole('button', { name: family })).toBeVisible()
  await expect(bar).toHaveCount(0)
})
