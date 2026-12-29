import { execFileSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'

// Every screen at every size. The screen tests only collect; the last test prints all faults of the run together.
test.describe.configure({ mode: 'serial' })

const WIDTHS = [1920, 1366, 1280, 911, 768, 412, 393, 360, 320]
const WEBKIT_WIDTHS = [1280, 390, 320]
const PYTHON = process.env.HOMETALLY_PYTHON ?? (process.platform === 'win32' ? '..\\.venv\\Scripts\\python.exe' : '../.venv/bin/python')
const PAGES = ['Overview', 'Transactions', 'Accounts', 'Fixed deposits', 'Members', 'Reports']
// Each dialog, the page it is opened from ('' is the list of families) and the button that opens it.
const DIALOGS = [['', 'Add family'], ['Members', 'Add members'], ['Accounts', 'Add account'], ['Overview', 'Add entry'], ['Fixed deposits', 'Add deposit']]

const faults = new Map<string, string[]>()
function fault(what: string, where: string) {
  faults.set(what, [...faults.get(what) ?? [], where])
}

test.beforeAll(({}, info) => {
  execFileSync(PYTHON, ['../backend/tests/mehra_family.py', info.project.use.baseURL!])
})

/** Faults on the screen as it is now. With a dialog open, only the dialog can be used, so only it is checked. */
function measure(touch: boolean) {
  const found: string[] = []
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const rgba = (colour: string) => {
    pen.clearRect(0, 0, 1, 1)
    pen.fillStyle = colour
    pen.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top: number[], under: number[]) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3])).concat(1)
  const light = (c: number[]) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const v = c[i] / 255
    return sum + weight * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  }, 0)
  const background = (el: Element) => {
    const layers: number[][] = []
    for (let up: Element | null = el; up; up = up.parentElement) {
      const colour = rgba(getComputedStyle(up).backgroundColor)
      if (colour[3]) layers.push(colour)
      if (colour[3] === 1) break
    }
    return layers.reduceRight((under, layer) => over(layer, under), rgba(getComputedStyle(document.body).backgroundColor))
  }
  const name = (el: Element) => `${el.tagName.toLowerCase()}${el.classList.length ? '.' + [...el.classList].join('.') : ''} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}"`
  const shown = (el: Element) => {
    const box = el.getBoundingClientRect()
    // Text for screen readers only sits in a box clipped to nothing.
    for (let up: Element | null = el; up; up = up.parentElement) if (getComputedStyle(up).clipPath === 'inset(50%)') return false
    return box.width > 1 && box.height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }

  const extra = document.documentElement.scrollWidth - document.documentElement.clientWidth
  if (extra > 0) found.push(`page: scrolls sideways by ${extra}px`)
  const root = document.querySelector('dialog[open]') ?? document.body

  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (el.closest('svg') || !shown(el)) continue
    const style = getComputedStyle(el)
    const field = el.matches('input, select, textarea')
    if (field && parseFloat(style.fontSize) < 16) found.push(`${name(el)}: field text is ${style.fontSize}`)
    if (touch && el.matches('button, a[href], input:not([type=hidden]), select, textarea, summary')) {
      const box = (el.matches('[type=checkbox], [type=radio]') ? el.closest('label') ?? el : el).getBoundingClientRect()
      if (box.width < 43.5 || box.height < 43.5) found.push(`${name(el)}: control is ${Math.round(box.width)} by ${Math.round(box.height)}`)
    }
    const words = [...el.childNodes].filter(node => node.nodeType === 3 && node.textContent!.trim())
    if (!words.length || el.matches('option')) continue

    const range = document.createRange()
    range.selectNodeContents(words[0])
    const text = range.getBoundingClientRect()
    for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
      const clip = getComputedStyle(up)
      // A box that scrolls hides nothing for good.
      if (/auto|scroll/.test(clip.overflowX + clip.overflowY)) break
      if (!/hidden|clip/.test(clip.overflowX) || clip.textOverflow === 'ellipsis') continue
      const box = up.getBoundingClientRect()
      if (text.right > box.right + 1 || text.left < box.left - 1) found.push(`${name(el)}: text is cut off`)
      break
    }

    if (el.closest(':disabled')) continue
    const ground = background(el)
    const ink = over(rgba(style.color), ground)
    const [high, low] = [light(ink), light(ground)].sort((a, b) => b - a)
    const ratio = (high + 0.05) / (low + 0.05)
    const needed = parseFloat(style.fontSize) >= 24 ? 3 : 4.5
    if (ratio < needed) found.push(`${name(el)}: contrast ${ratio.toFixed(2)} of ${needed}`)
  }
  return found
}

async function sweep(page: Page, screen: string, engine: string) {
  for (const width of engine === 'webkit' ? WEBKIT_WIDTHS : WIDTHS) {
    await page.setViewportSize({ width, height: 800 })
    for (const colorScheme of ['light', 'dark'] as const) {
      // No mode has been picked, so the app follows this, as it does the device.
      await page.emulateMedia({ colorScheme })
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
      for (const what of await page.evaluate(measure, width <= 768)) fault(`${screen} | ${what}`, `${width} ${colorScheme}`)
    }
  }
}

/** Opens a screen at desktop size. '' is the list of families. */
async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'))
  await page.goto('/')
  const family = page.getByRole('button', { name: /Mehra/ }).first()
  await expect(family).toBeVisible()
  if (!name) return
  await family.click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
  await page.waitForLoadState('networkidle')
}

for (const name of ['', ...PAGES]) {
  const screen = name || 'Families'
  test(`sizes: ${screen}`, async ({ page, browserName }) => {
    try {
      await open(page, name)
      await sweep(page, screen, browserName)
    } catch (error) {
      fault(`${screen} | could not be checked: ${(error as Error).message.split('\n')[0]}`, browserName)
    }
  })
}

for (const [from, action] of DIALOGS) {
  test(`sizes: ${action} dialog`, async ({ page, browserName }) => {
    try {
      await open(page, from)
      await page.getByRole('button', { name: action }).first().click({ timeout: 5000 })
      await expect(page.getByRole('dialog')).toBeVisible()
      await sweep(page, `${action} dialog`, browserName)
    } catch (error) {
      fault(`${action} dialog | could not be checked: ${(error as Error).message.split('\n')[0]}`, browserName)
    }
  })
}

test('sizes: no faults on any screen', () => {
  const report = [...faults].map(([what, where]) => `${what}  [${where.join(', ')}]`)
  expect(report.join('\n')).toBe('')
})
