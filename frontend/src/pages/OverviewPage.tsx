import { useEffect, useRef } from 'react'
import { api } from '../api'
import type { Account, Deposit, MonthSummary, Statement, Summary } from '../api'
import { AccountList } from '../components/AccountList'
import { IncomePie } from '../components/pie/IncomePie'
import { StatementTable } from '../components/StatementTable'
import { rupees } from '../format'
import { currentMonth } from '../months'
import { entriesLink, overviewSentence, pieHeading, pieIntro, pieSlices, sitsHeading } from '../sentences'
import { useLoaded } from '../useLoaded'
import '../styles/pages.css'
import '../styles/overview.css'

const RECENT_ROWS = 6

type Props = {
  familyId: string
  month: string
  version: number
  accounts: Account[]
  deposits: Deposit[]
  summary: Summary
  onOpenAccount: (accountId: string) => void
  onShowDeposits: () => void
  onShowEntries: () => void
  onAddAccount: () => void
}

export function LoadError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return <div role="alert" className="app-error"><p>{error}</p><button type="button" onClick={onRetry}>Try again</button></div>
}

export function OverviewPage(props: Props) {
  // Another family starts from nothing, so that one family's figures are never shown under another.
  return <Overview key={props.familyId} {...props}/>
}

function Overview({ familyId, month, version, accounts, deposits, summary, onOpenAccount, onShowDeposits, onShowEntries, onAddAccount }: Props) {
  const current = currentMonth(new Date())
  // Loaded as one, so that the sentence and the statement never tell of different moments.
  const { data, error, retry } = useLoaded(`/groups/${familyId}/months/${month}`, version, path =>
    Promise.all([api<MonthSummary>(path), api<Statement>(`/groups/${familyId}/statement?month=${month}`)]))
  const [figures, statement] = data ?? []
  const sentence = figures && statement && overviewSentence(figures, current, statement.rows.length > 0)
  const entryCount = statement?.rows.filter(row => row.kind !== 'Opening').length ?? 0
  const heading = useRef<HTMLHeadingElement>(null)
  const hadNone = useRef(!accounts.length)

  useEffect(() => {
    // The first account takes the "Add account" button away, and the keyboard focus with it.
    if (hadNone.current && accounts.length && document.activeElement === document.body) heading.current?.focus()
    hadNone.current = !accounts.length
  }, [accounts.length])

  return <>
    {error && <LoadError error={error} onRetry={retry}/>}
    {!sentence && !error && <p className="ov-quiet" role="status">Loading…</p>}
    {sentence && <h1 className="ov-sentence" ref={heading} tabIndex={-1}>{sentence.before}{sentence.key && <span className="ov-key">{sentence.key}</span>}{sentence.after}</h1>}
    {!accounts.length && <div className="ov-first">
      <p>Add your first bank or cash account.</p>
      <button type="button" className="button button-main" onClick={onAddAccount}>Add account</button>
    </div>}
    {figures && <IncomePie heading={pieHeading(figures)} intro={pieIntro(figures.income_by_member)} slices={pieSlices(figures)}/>}
    <div className="ov-columns">
      {(accounts.length > 0 || deposits.length > 0) && <section className="ov-sits">
        <h2 className="ov-h2">{sitsHeading(summary.assets, month !== current)}</h2>
        <AccountList accounts={accounts} deposits={deposits} onOpenAccount={onOpenAccount} onShowDeposits={onShowDeposits}/>
        <p className="ov-family-total"><span>Family total</span><span className="amount">{rupees(summary.assets)}</span></p>
      </section>}
      {accounts.length > 0 && statement && <section className="ov-statement">
        <div className="ov-head">
          <h2 className="ov-h2">Family statement, bank and cash</h2>
          <span className="ov-phone-note">Balance under amount</span>
          {entryCount > 0 && <button type="button" className="ov-link" onClick={onShowEntries}>{entriesLink(entryCount, statement.month, current)}</button>}
        </div>
        <StatementTable statement={statement} view="family" last={RECENT_ROWS}/>
      </section>}
    </div>
  </>
}
