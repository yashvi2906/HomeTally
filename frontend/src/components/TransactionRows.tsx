import type { Entry } from '../api'
import { rupees } from '../format'
import { shortDate } from '../sentences'

/** The server sends the member's name with each entry. */
export type EntryRow = Entry & { member?: string }

const SIGNS: Record<string, string> = { Expense: '\u2212', Income: '+' }
const NO_CATEGORY: Record<string, string> = { Expense: 'Uncategorized', Income: 'Income', Transfer: 'Transfer' }

// Blanks read as they do in the statement.
export const categoryText = (entry: EntryRow) => entry.category.trim() || NO_CATEGORY[entry.kind]
export const memberText = (entry: EntryRow) => entry.member?.trim() || 'Family'

type Props = { entries: EntryRow[]; onCancel: (id: string) => boolean }

export function TransactionRows({ entries, onCancel }: Props) {
  return (
    <div className="table-frame">
      <table className="data-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {['Date', 'Particulars', 'Member', 'Category'].map(name => <th key={name} role="columnheader" scope="col">{name}</th>)}
            <th role="columnheader" scope="col" className="num">Amount</th>
            <th role="columnheader" scope="col"><span className="visually-hidden">Action</span></th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {entries.map(entry => {
            const cancelled = entry.status !== 'Posted'
            return (
              <tr key={entry.id} role="row" tabIndex={-1} className={cancelled ? 'is-cancelled' : undefined}>
                <td role="cell" className="nowrap">{shortDate(entry.date)}</td>
                <td role="cell" className="title">{entry.description}{cancelled && <span className="mark">Cancelled</span>}</td>
                <td role="cell">{memberText(entry)}</td>
                <td role="cell">{categoryText(entry)}</td>
                <td role="cell" className="num amount-cell">
                  <span className={entry.kind === 'Income' && !cancelled ? 'money-in' : undefined}>{SIGNS[entry.kind]}{rupees(entry.amount)}</span>
                </td>
                <td role="cell" className="actions">
                  {!cancelled && <button type="button" className="button-plain" aria-label={`Cancel ${entry.description}`} onClick={event => {
                    // The button goes away with the cancel, so the row takes the keyboard focus.
                    const row = event.currentTarget.closest('tr')
                    if (onCancel(entry.id)) row?.focus()
                  }}>Cancel</button>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
