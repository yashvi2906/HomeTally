import { useState, type CSSProperties, type FormEvent } from 'react'
import type { Member, Report } from '../api'
import { MemberSelect } from '../components/MemberSelect'
import { rupees } from '../format'
import { currentMonth, monthName } from '../months'
import { useLoaded } from '../useLoaded'
import '../styles/pages.css'

type Props = { familyId: string; members: Member[]; version: number }

const SERIES = [['Income', 'Income', 'series-income'], ['Expense', 'Spending', 'series-spending']] as const

function Figures({ report }: { report: Report }) {
  const current = currentMonth(new Date())
  const months = Object.entries(report.monthly).sort(([a], [b]) => a.localeCompare(b))
  const amounts = months.flatMap(([, totals]) => [totals.Income, totals.Expense])
  // One scale for all months, so that bars can be compared with each other.
  const largest = Math.max(...amounts.map(Number), 1)
  const amountWidth = Math.max(...amounts.map(amount => rupees(amount).length), 1) + 'ch'
  const categories = Object.entries(report.expense_categories).sort(([, a], [, b]) => Number(b) - Number(a))

  if (!months.length) {
    return <div className="empty-state"><p>No income or spending in this range. Widen the dates, choose All members, or add an entry.</p></div>
  }
  return (
    <>
      <h2 className="page-heading">Income and spending</h2>
      <ul className="legend" aria-label="Chart key">
        {SERIES.map(([, label, series]) => <li key={label}><span className={'swatch ' + series} aria-hidden="true"/>{label}</li>)}
      </ul>
      <div style={{ '--amount-width': amountWidth } as CSSProperties}>
        {months.map(([month, totals]) => (
          <section className="month-bars" key={month}>
            <h3>{monthName(month, current)}</h3>
            <div className="bar-rows">
              {SERIES.map(([key, label, series]) => (
                <div className="bar-row" key={key}>
                  <span>{label}</span>
                  <span aria-hidden="true">
                    {Number(totals[key]) > 0 && <span className={'bar ' + series} style={{ width: `max(2px, ${Number(totals[key]) / largest * 100}%)` }}/>}
                  </span>
                  <span className="amount">{rupees(totals[key])}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      {categories.length > 0 && (
        <>
          <h2 className="page-heading">Spending by category</h2>
          <ul className="ruled">
            {categories.map(([name, value]) => (
              <li key={name}><span>{name || 'No category'}</span><span className="amount">{rupees(value)}</span></li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

export function ReportsPage({ familyId, members, version }: Props) {
  // The query string of the chosen filters, empty for all.
  const [query, setQuery] = useState('')
  const path = '/groups/' + familyId + '/reports'
  const { data, error, retry } = useLoaded<Report>(path + query, version)

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const chosen = new URLSearchParams()
    new FormData(event.currentTarget).forEach((value, key) => { if (value) chosen.set(key, String(value)) })
    setQuery(chosen.size ? '?' + chosen.toString() : '')
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Reports</h1>
        {/* A refused range would open the server's error in place of the app. */}
        {!error && <a className="button" href={'/api/v1' + path + '.csv' + query}>Export CSV</a>}
      </div>
      <form className="filters" onSubmit={apply}>
        <label>From<input type="date" name="start" /></label>
        <label>To<input type="date" name="end" /></label>
        <MemberSelect members={members} name="member_id" label="Member" />
        <button className="button">Apply filters</button>
      </form>
      {error ? (
        <div role="alert" className="alert" style={{ marginTop: 24 }}>
          {error}
          <button type="button" className="button" onClick={retry}>Try again</button>
        </div>
      ) : data ? <Figures report={data} /> : <p className="page-note" role="status">Loading the report…</p>}
    </>
  )
}
