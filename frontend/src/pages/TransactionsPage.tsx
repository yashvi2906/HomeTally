import { useState } from 'react'
import type { Entry } from '../api'
import { TransactionRows, categoryText, memberText, type EntryRow } from '../components/TransactionRows'
import { currentMonth, monthName } from '../months'
import '../styles/pages.css'

type Props = {
  entries: Entry[]
  month: string
  onAdd: () => void
  onCancel: (entryId: string) => void
}

export function TransactionsPage({ entries, month, onAdd, onCancel }: Props) {
  const [search, setSearch] = useState('')
  const name = monthName(month, currentMonth(new Date()))
  // The server lists them newest first.
  const inMonth: EntryRow[] = entries.filter(entry => entry.date.slice(0, 7) === month)
  const wanted = search.trim().toLowerCase()
  const visible = inMonth.filter(e => [e.description, categoryText(e), memberText(e)].join('\n').toLowerCase().includes(wanted))

  function cancel(id: string) {
    const entry = inMonth.find(e => e.id === id)
    const sure = window.confirm(`Cancel "${entry?.description}"? It stays in the list and the account balance goes back.`)
    if (sure) onCancel(id)
    return sure
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Transactions</h1>
      </div>
      {!inMonth.length ? (
        <div className="empty-state">
          <p>Nothing is recorded for {name} yet. Add an entry, or pick another month above.</p>
          {/* Named apart from the header's button. */}
          <button type="button" className="button" onClick={onAdd}>Record the first entry</button>
        </div>
      ) : (
        <>
          <label className="search">
            Search {name}
            <input type="search" value={search} placeholder="Description, category or member" onChange={e => setSearch(e.target.value)} />
          </label>
          {visible.length
            ? <TransactionRows entries={visible} onCancel={cancel} />
            : <div className="empty-state"><p>No entry in {name} matches “{search.trim()}”. Try another word or clear the search.</p></div>}
        </>
      )}
    </>
  )
}
