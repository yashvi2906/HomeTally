import { describe, expect, test } from 'vitest'
import type { MonthSummary, Statement, StatementRow } from './api'
import { accountSentence, entriesLink, lastRows, overviewSentence, pieHeading, pieIntro, pieSlices, shortDate, sitsHeading, type Sentence } from './sentences'

const NOW = '2026-12'
const text = ({ before, key, after }: Sentence) => before + key + after

const summary = (income: string, expense: string, kept: string, month = NOW): MonthSummary =>
  ({ month, income, expense, kept, income_by_member: [], categories: [] })

const row = (change: Partial<StatementRow>): StatementRow =>
  ({ id: 'r', date: '2026-12-03', description: 'Rent', category: 'Rent', member: 'Vikram', kind: 'Expense', in: null, out: '1', moved: null, balance: '0', ...change })

const statement = (change: Partial<Statement>): Statement =>
  ({ month: NOW, brought_forward: '146740.00', closing: '186400.00', change: '39660.00', total_in: '96000.00', total_out: '56340.00', rows: [], ...change })

const salary = { name: 'Salary account', opening_date: '2026-11-30' }

describe('the sentences of the design', () => {
  test('money left over', () => {
    const sentence = overviewSentence(summary('142000.00', '84500.00', '57500.00'), NOW, true)
    expect(text(sentence)).toBe('In December ₹1,42,000 came in, ₹84,500 went out, and the family kept ₹57,500.')
    expect(sentence.key).toBe('kept ₹57,500')
  })
  test('spent more than came in', () => {
    const sentence = overviewSentence(summary('40000.00', '52000.00', '-12000.00'), NOW, true)
    expect(text(sentence)).toBe('In December ₹40,000 came in and ₹52,000 went out, ₹12,000 more than came in.')
    expect(sentence.key).toBe('₹12,000 more than came in')
  })
  test('exactly even', () => {
    const sentence = overviewSentence(summary('40000.00', '40000.00', '0.00'), NOW, true)
    expect(text(sentence)).toBe('In December ₹40,000 came in and all of it went out.')
    expect(sentence.key).toBe('all of it went out')
  })
  test('nothing recorded', () => {
    expect(overviewSentence(summary('0.00', '0.00', '0.00'), NOW, false)).toEqual({ before: 'Nothing is recorded for December yet.', key: '', after: '' })
  })
  test('entries, but no income or spending', () => {
    expect(text(overviewSentence(summary('0.00', '0.00', '0.00'), NOW, true))).toBe('No money came in or went out in December yet.')
  })
  test('account, current month', () => {
    const sentence = accountSentence(salary, statement({}), NOW)
    expect(text(sentence)).toBe('Salary account now holds ₹1,86,400, up ₹39,660 since 1 December.')
    expect(sentence.key).toBe('₹1,86,400')
  })
  test('account, past month', () => {
    const past = statement({ month: '2026-11', closing: '146740.00', change: '-2000.00' })
    expect(text(accountSentence(salary, past, NOW))).toBe('Salary account held ₹1,46,740 at the end of November, down ₹2,000 over the month.')
  })
  test('account, no change', () => {
    expect(text(accountSentence(salary, statement({ change: '0.00' }), NOW))).toBe('Salary account now holds ₹1,86,400, unchanged since 1 December.')
    expect(text(accountSentence(salary, statement({ change: '0.00', month: '2026-11' }), NOW))).toBe('Salary account held ₹1,86,400 at the end of November, unchanged over the month.')
  })
})

describe('cases around them', () => {
  test('a month of another year is named with its year', () => {
    expect(text(overviewSentence(summary('0.00', '0.00', '0.00', '2025-12'), NOW, false))).toBe('Nothing is recorded for December 2025 yet.')
    expect(text(accountSentence({ name: 'Old', opening_date: '2025-01-01' }, statement({ month: '2025-12', closing: '5.00', change: '0.00' }), NOW)))
      .toBe('Old held ₹5 at the end of December 2025, unchanged over the month.')
  })
  test('an account opened during the month has no comparison', () => {
    const opened = statement({ rows: [row({ kind: 'Opening' })] })
    expect(text(accountSentence({ name: 'Salary account', opening_date: '2026-12-05' }, opened, NOW))).toBe('Salary account now holds ₹1,86,400.')
    expect(text(accountSentence(salary, { ...opened, month: '2026-11' }, NOW))).toBe('Salary account held ₹1,86,400 at the end of November.')
  })
  test('a month before the account opened', () => {
    const empty = statement({ month: '2026-10', closing: '0.00', change: '0.00' })
    expect(accountSentence(salary, empty, NOW)).toEqual({ before: 'Salary account was not open yet in October.', key: '', after: '' })
  })

  const entry = (description: string, amount: string) => ({ date: '2026-12-01', description, amount })
  const withCategory = (kept: string, entries: { date: string; description: string; amount: string }[]): MonthSummary =>
    ({ ...summary('142000.00', '84500.00', kept), categories: [{ name: 'Groceries', slot: 3, amount: '14860.00', entries }] })

  test('Kept comes first, only when something was kept, then the categories', () => {
    const slices = pieSlices(withCategory('57500.00', [entry('Rent', '32000.00')]))
    expect(slices.map(slice => [slice.name, slice.slot])).toEqual([['Kept', 0], ['Groceries', 3]])
    expect(slices[0].note).toBe('What stayed from ₹1,42,000 after ₹84,500 of spending')
    expect(slices[1].note).toBe('1 entry: Rent ₹32,000')
    expect(pieSlices(withCategory('0.00', [])).map(slice => slice.name)).toEqual(['Groceries'])
    expect(pieSlices(withCategory('-1.00', [])).map(slice => slice.name)).toEqual(['Groceries'])
  })
  test('up to four entries are all listed, in the order given', () => {
    const entries = [entry('Monthly ration', '6480.00'), entry('Monthly groceries', '2900.00'), entry('Fruit', '3340.00'), entry('Weekly groceries', '2140.00')]
    expect(pieSlices(withCategory('0', entries))[0].note).toBe('4 entries: Monthly ration ₹6,480; Monthly groceries ₹2,900; Fruit ₹3,340; Weekly groceries ₹2,140')
  })
  test('with more, the four largest and a count of the rest', () => {
    const entries = Array.from({ length: 30 }, (_, i) => entry(`E${i + 1}`, `${i + 1}.00`))
    expect(pieSlices(withCategory('0', entries))[0].note).toBe('30 entries, largest: E30 ₹30; E29 ₹29; E28 ₹28; E27 ₹27; and 26 more')
    expect(entries[0].description).toBe('E1') // the API's list is left as it was
  })
  test('a long description is shortened', () => {
    expect(pieSlices(withCategory('0', [entry('x'.repeat(41), '1.00')]))[0].note).toBe(`1 entry: ${'x'.repeat(39)}… ₹1`)
    expect(pieSlices(withCategory('0', [entry('x'.repeat(40), '1.00')]))[0].note).toBe(`1 entry: ${'x'.repeat(40)} ₹1`)
  })
  test('the pie heading', () => {
    expect(pieHeading(summary('142000.00', '84500.00', '57500.00'))).toBe('Where the ₹1,42,000 went')
    expect(pieHeading(summary('40000.00', '52000.00', '-12000.00'))).toBe('Where the ₹52,000 of spending went')
    expect(pieHeading(summary('40000.00', '40000.00', '0.00'))).toBe('Where the ₹40,000 of spending went')
  })
  test('the pie intro names who the income came from', () => {
    const hint = 'Drag the pie to turn it, or pick a slice to see its entries.'
    const members = [{ member: 'Vikram', amount: '96000.00' }, { member: 'Anita', amount: '46000.00' }, { member: 'Riya', amount: '500.00' }]
    expect(pieIntro([])).toBe(`No money came in. ${hint}`)
    expect(pieIntro(members.slice(0, 1))).toBe(`Vikram ₹96,000. ${hint}`)
    expect(pieIntro(members.slice(0, 2))).toBe(`Vikram ₹96,000 and Anita ₹46,000. ${hint}`)
    expect(pieIntro(members)).toBe(`Vikram ₹96,000, Anita ₹46,000 and Riya ₹500. ${hint}`)
  })
  test('where the money sits', () => {
    expect(sitsHeading('1045100.00', false)).toBe('Where the ₹10,45,100 sits')
    expect(sitsHeading('1045100.00', true)).toBe('Where the ₹10,45,100 sits today')
  })
  test('the link to the entries', () => {
    expect(entriesLink(19, NOW, NOW)).toBe('All 19 December entries')
    expect(entriesLink(1, '2025-12', NOW)).toBe('See the December 2025 entry')
  })
  test('dates', () => {
    expect(shortDate('2026-12-01')).toBe('1 Dec')
    expect(shortDate('2027-09-02', true)).toBe('2 Sep 2027')
  })
  test('the last rows, after the balance before them', () => {
    const rows = Array.from({ length: 8 }, (_, i) => row({ id: `${i}`, date: `2026-12-${String(i + 1).padStart(2, '0')}`, balance: `${i + 1}00` }))
    const all = statement({ brought_forward: '50', rows })
    expect(lastRows(all, 6)).toEqual({ forward: { date: '2026-12-02', balance: '200' }, rows: rows.slice(2) })
    expect(lastRows(all)).toEqual({ forward: { date: '2026-12-01', balance: '50' }, rows })
    expect(lastRows(statement({ brought_forward: '50', rows: rows.slice(3, 5) }), 6).forward).toEqual({ date: '2026-12-01', balance: '50' })
  })
})
