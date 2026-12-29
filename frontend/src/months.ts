// A month is written 'YYYY-MM', so months sort and compare as text.

// Fixed English names, so the screen does not change with the browser's language.
const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** How many months the tabs show at once, and how far Earlier and Later move. */
export const TABS = 6

const count = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1
const written = (months: number) => `${Math.floor(months / 12)}-${String(months % 12 + 1).padStart(2, '0')}`

export function addMonths(month: string, by: number): string {
  return written(count(month) + by)
}

export function monthWindow(last: string, size = TABS): string[] {
  return Array.from({ length: size }, (_, i) => addMonths(last, i - size + 1))
}

/** The last tab of the window that holds `month`. Windows are counted back from the current month and never pass it. */
export function windowEnd(month: string, current: string, size = TABS): string {
  const windowsBack = Math.max(0, Math.floor((count(current) - count(month)) / size))
  return addMonths(current, -windowsBack * size)
}

const nameOf = (month: string) => NAMES[Number(month.slice(5, 7)) - 1]
const sameYear = (month: string, current: string) => month.slice(0, 4) === current.slice(0, 4)

/** A month as a sentence names it: 'December', or 'December 2025' when that is not this year. */
export function monthName(month: string, current: string): string {
  return sameYear(month, current) ? nameOf(month) : `${nameOf(month)} ${month.slice(0, 4)}`
}

/** A month as its tab names it: the year shows for another year, and always on January. */
export function monthTab(month: string, current: string): string {
  const short = nameOf(month).slice(0, 3)
  return sameYear(month, current) && !month.endsWith('-01') ? short : `${short} ${month.slice(2, 4)}`
}

/** The month on this device's calendar, not the one in UTC. */
export function currentMonth(now: Date): string {
  return written(now.getFullYear() * 12 + now.getMonth())
}
