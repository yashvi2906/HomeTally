import { afterEach, expect, test, vi } from 'vitest'
import { addMonths, currentMonth, monthName, monthTab, monthWindow, windowEnd } from './months'

afterEach(() => { vi.unstubAllEnvs() })

test('a window is the six months that end with the given one', () => {
  expect(monthWindow('2026-12')).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'])
})

test('a window runs back into the year before', () => {
  expect(monthWindow('2027-02')).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02'])
})

test.each([['2027-02', -6, '2026-08'], ['2026-08', 6, '2027-02'], ['2026-12', 1, '2027-01']])('%s moved by %i months is %s', (month, by, moved) => {
  expect(addMonths(month, by)).toBe(moved)
})

// Windows are counted back from the current month, so Earlier and Later land on the same six tabs each time.
test.each([
  ['2026-12', '2026-12'], ['2026-07', '2026-12'], ['2026-06', '2026-06'], ['2026-01', '2026-06'], ['2025-12', '2025-12'],
  ['2027-03', '2026-12'],
])('the window holding %s ends with %s', (month, end) => {
  expect(windowEnd(month, '2026-12')).toBe(end)
})

test.each([
  ['2026-12', '2026-12', 'Dec'], ['2026-09', '2026-12', 'Sep'],
  // January always says which year it opens.
  ['2027-01', '2027-02', 'Jan 27'], ['2026-01', '2026-12', 'Jan 26'],
  // Any month of another year says so.
  ['2025-07', '2026-12', 'Jul 25'], ['2026-12', '2027-02', 'Dec 26'],
])('the tab for %s, seen in %s, reads %s', (month, current, label) => {
  expect(monthTab(month, current)).toBe(label)
})

test.each([
  ['2026-12', '2026-12', 'December'], ['2026-01', '2026-12', 'January'],
  ['2025-12', '2026-12', 'December 2025'], ['2026-12', '2027-01', 'December 2026'],
])('%s, seen in %s, is named %s', (month, current, name) => {
  expect(monthName(month, current)).toBe(name)
})

test('the current month is the local one: just after midnight on 1 January in India it is January', () => {
  vi.stubEnv('TZ', 'Asia/Kolkata')
  const now = new Date('2026-12-31T19:00:00Z')
  expect([now.getDate(), now.getHours()]).toEqual([1, 0])
  expect(currentMonth(now)).toBe('2027-01')
})
