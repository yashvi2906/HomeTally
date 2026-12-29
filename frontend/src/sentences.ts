// Every piece of text on the overview and account pages that depends on the figures.
// Money is added up on the server; here amounts are only compared, sorted and written out.
import type { Account, CategorySlice, MonthSummary, Statement, StatementRow } from './api'
import type { PieSlice } from './components/pie/IncomePie'
import { rupees } from './format'
import { monthName } from './months'

/** `key` is the part that is underlined in the UI colour. */
export type Sentence = { before: string; key: string; after: string }

const LISTED_ENTRIES = 4
const LONGEST_DESCRIPTION = 40
const PIE_HINT = 'Drag the pie to turn it, or pick a slice to see its entries.'
const names = new Intl.ListFormat('en-GB')

const unsigned = (amount: string) => amount.replace('-', '')
const plain = (before: string): Sentence => ({ before, key: '', after: '' })

/** "1 Dec", or "1 Dec 2026". */
export function shortDate(date: string, withYear = false): string {
  // The month is named as if from its own year, so that the name comes without one.
  const day = `${Number(date.slice(8, 10))} ${monthName(date.slice(0, 7), date.slice(0, 7)).slice(0, 3)}`
  return withYear ? `${day} ${date.slice(0, 4)}` : day
}

/** `recorded`: the month's statement has rows, such as a transfer or an opening balance. */
export function overviewSentence(month: MonthSummary, current: string, recorded: boolean): Sentence {
  const name = monthName(month.month, current)
  const income = Number(month.income), expense = Number(month.expense), kept = Number(month.kept)
  if (!income && !expense) return plain(recorded ? `No money came in or went out in ${name} yet.` : `Nothing is recorded for ${name} yet.`)
  const came = `In ${name} ${rupees(month.income)} came in`
  if (kept > 0) return { before: `${came}, ${rupees(month.expense)} went out, and the family `, key: `kept ${rupees(month.kept)}`, after: '.' }
  if (kept < 0) return { before: `${came} and ${rupees(month.expense)} went out, `, key: `${rupees(unsigned(month.kept))} more than came in`, after: '.' }
  return { before: `${came} and `, key: 'all of it went out', after: '.' }
}

export function accountSentence(account: Pick<Account, 'name' | 'opening_date'>, statement: Statement, current: string): Sentence {
  const name = monthName(statement.month, current)
  if (account.opening_date.slice(0, 7) > statement.month) return plain(`${account.name} was not open yet in ${name}.`)
  const now = statement.month === current
  const before = `${account.name} ${now ? 'now holds' : 'held'} `
  const key = rupees(statement.closing)
  const when = now ? '' : ` at the end of ${name}`
  // An account opened during the month has nothing to compare with.
  if (statement.rows.some(row => row.kind === 'Opening')) return { before, key, after: `${when}.` }
  const change = Number(statement.change)
  const moved = change ? `${change > 0 ? 'up' : 'down'} ${rupees(unsigned(statement.change))}` : 'unchanged'
  return { before, key, after: `${when}, ${moved} ${now ? `since 1 ${name}` : 'over the month'}.` }
}

function shorten(description: string): string {
  const letters = Array.from(description)
  return letters.length > LONGEST_DESCRIPTION ? `${letters.slice(0, LONGEST_DESCRIPTION - 1).join('')}…` : description
}

function entriesNote(entries: CategorySlice['entries']): string {
  const written = (entry: CategorySlice['entries'][number]) => `${shorten(entry.description)} ${rupees(entry.amount)}`
  if (entries.length <= LISTED_ENTRIES) return `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}: ${entries.map(written).join('; ')}`
  const largest = [...entries].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, LISTED_ENTRIES)
  return `${entries.length} entries, largest: ${largest.map(written).join('; ')}; and ${entries.length - LISTED_ENTRIES} more`
}

export function pieSlices(month: MonthSummary): PieSlice[] {
  const spending = month.categories.map(({ name, slot, amount, entries }) => ({ name, slot, amount, note: entriesNote(entries) }))
  if (!(Number(month.kept) > 0)) return spending
  const note = `What stayed from ${rupees(month.income)} after ${rupees(month.expense)} of spending`
  return [{ name: 'Kept', slot: 0, amount: month.kept, note }, ...spending]
}

export function pieHeading(month: MonthSummary): string {
  return Number(month.kept) > 0 ? `Where the ${rupees(month.income)} went` : `Where the ${rupees(month.expense)} of spending went`
}

export function pieIntro(income: MonthSummary['income_by_member']): string {
  const from = income.length ? names.format(income.map(item => `${item.member} ${rupees(item.amount)}`)) : 'No money came in'
  return `${from}. ${PIE_HINT}`
}

export function sitsHeading(assets: string, past: boolean): string {
  return `Where the ${rupees(assets)} sits${past ? ' today' : ''}`
}

export function entriesLink(count: number, month: string, current: string): string {
  const name = monthName(month, current)
  return count === 1 ? `See the ${name} entry` : `All ${count} ${name} entries`
}

/** The statement's last rows (all of them when `last` is left out) and the balance brought forward to them. */
export function lastRows(statement: Statement, last?: number): { forward: { date: string; balance: string }; rows: StatementRow[] } {
  const skipped = last === undefined ? 0 : Math.max(0, statement.rows.length - last)
  const earlier = statement.rows[skipped - 1]
  const forward = earlier
    ? { date: earlier.date, balance: earlier.balance }
    : { date: `${statement.month}-01`, balance: statement.brought_forward }
  return { forward, rows: statement.rows.slice(skipped) }
}
