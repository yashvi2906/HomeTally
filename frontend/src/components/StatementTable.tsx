import { useSyncExternalStore } from 'react'
import type { Statement, StatementRow } from '../api'
import { rupees } from '../format'
import { currentMonth, monthName } from '../months'
import { lastRows, shortDate } from '../sentences'

type Props = { statement: Statement; view: 'family' | 'account'; last?: number }

const PHONE = '(max-width: 767px)'

function watchPhone(changed: () => void) {
  const query = window.matchMedia(PHONE)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/** Money in and out carry a sign, so that colour is never the only difference. */
function phoneAmount(row: StatementRow): string {
  if (row.moved) return `moved ${rupees(row.moved)}`
  if (row.in) return `${Number(row.in) > 0 ? '+' : ''}${rupees(row.in)}`
  return `\u2212${rupees(row.out ?? 0)}`
}

/** A table, or two-line rows with the newest first on a phone. Only one of them is in the page. */
export function StatementTable({ statement, view, last }: Props) {
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches)
  const { forward, rows } = lastRows(statement, last)
  const month = monthName(statement.month, currentMonth(new Date()))
  const total = view === 'family' ? month : 'Total'
  const detail = (row: StatementRow) => view === 'family' ? row.member : row.category

  if (phone) return <ul className="ov-lines amount">
    {[...rows].reverse().map(row => <li key={row.id}>
      <span className="ov-what">{row.description}</span>
      <span className={row.in ? 'ov-money ov-in' : 'ov-money'}>{phoneAmount(row)}</span>
      <span className="ov-second">{[shortDate(row.date), detail(row)].filter(Boolean).join(', ')}</span>
      <span className="ov-second ov-right"><span className="visually-hidden">Balance </span>{rupees(row.balance)}</span>
    </li>)}
    <li>
      <span className="ov-second">Balance brought forward, {shortDate(forward.date)}</span>
      <span className="ov-right">{rupees(forward.balance)}</span>
    </li>
    <li className="ov-sum"><span>{total} in</span><span className="ov-right ov-in">{rupees(statement.total_in)}</span></li>
    <li className="ov-sum"><span>{total} out</span><span className="ov-right">{rupees(statement.total_out)}</span></li>
    <li className="ov-sum"><span>Balance</span><span className="ov-right">{rupees(statement.closing)}</span></li>
  </ul>

  return <div className="ov-table">
    <table>
      <caption className="visually-hidden">{view === 'family' ? 'Family statement' : 'Account statement'} for {month}</caption>
      <thead><tr>
        <th scope="col">Date</th>
        <th scope="col" className="ov-wide">Particulars</th>
        <th scope="col" className="ov-third">{view === 'family' ? 'Member' : 'Category'}</th>
        <th scope="col" className="ov-num">Out</th>
        <th scope="col" className="ov-num">In</th>
        <th scope="col" className="ov-num">Balance</th>
      </tr></thead>
      <tbody>
        <tr>
          <th scope="row">{shortDate(forward.date)}</th>
          <td className="ov-quiet">Balance brought forward</td>
          <td/><td/><td/>
          <td className="ov-num">{rupees(forward.balance)}</td>
        </tr>
        {rows.map(row => <tr key={row.id}>
          <th scope="row">{shortDate(row.date)}</th>
          <td className="ov-text">{row.description}</td>
          <td className="ov-text ov-quiet">{detail(row)}</td>
          <td className="ov-num">{row.moved ? <span className="ov-quiet">moved {rupees(row.moved)}</span> : row.out && rupees(row.out)}</td>
          <td className="ov-num ov-in">{row.in && rupees(row.in)}</td>
          <td className="ov-num ov-balance">{rupees(row.balance)}</td>
        </tr>)}
      </tbody>
      <tfoot><tr>
        <th scope="row">{total}</th>
        <td/><td/>
        <td className="ov-num">{rupees(statement.total_out)}</td>
        <td className="ov-num ov-in">{rupees(statement.total_in)}</td>
        <td className="ov-num">{rupees(statement.closing)}</td>
      </tr></tfoot>
    </table>
  </div>
}
