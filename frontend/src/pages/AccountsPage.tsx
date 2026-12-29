import { useEffect, useRef, type ReactNode } from 'react'
import type { Account, Deposit, Statement } from '../api'
import { AccountList } from '../components/AccountList'
import { StatementTable } from '../components/StatementTable'
import { currentMonth } from '../months'
import { accountSentence } from '../sentences'
import { useLoaded } from '../useLoaded'
import { LoadError } from './OverviewPage'
import '../styles/pages.css'
import '../styles/overview.css'

type Props = {
  familyId: string
  month: string
  version: number
  accounts: Account[]
  deposits: Deposit[]
  accountId?: string
  onOpenAccount: (accountId: string) => void
  onShowDeposits: () => void
  onAddAccount: () => void
}

export function AccountsPage({ familyId, month, version, accounts, deposits, accountId, onOpenAccount, onShowDeposits, onAddAccount }: Props) {
  const account = accounts.find(item => item.id === accountId) ?? accounts[0]
  const list = <aside className="ov-aside" aria-labelledby="ov-accounts-title">
    <h2 className="ov-h2" id="ov-accounts-title">Accounts and deposits</h2>
    <AccountList accounts={accounts} deposits={deposits} selectedId={account?.id} onOpenAccount={onOpenAccount} onShowDeposits={onShowDeposits}/>
    <button type="button" className={account ? 'button' : 'button button-main'} onClick={onAddAccount}>Add account</button>
  </aside>

  if (!account) return <>
    <h1 className="ov-sentence">Add your first bank or cash account.</h1>
    {list}
  </>
  return <Chosen account={account} list={list} familyId={familyId} month={month} version={version}/>
}

type ChosenProps = { account: Account; list: ReactNode; familyId: string; month: string; version: number }

function Chosen({ account, list, familyId, month, version }: ChosenProps) {
  const ofAccount = `&account_id=${account.id}`
  const { data: loaded, dataPath, error, retry } = useLoaded<Statement>(`/groups/${familyId}/statement?month=${month}${ofAccount}`, version)
  // While another account's statement is on its way, the last one must not appear under this name.
  const data = dataPath?.endsWith(ofAccount) ? loaded : undefined
  const sentence = data && accountSentence(account, data, currentMonth(new Date()))
  const kind = account.kind === 'CASH' ? 'Cash' : 'Bank account'
  const page = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Coming from the overview, or from the first "Add account", the button that had the focus is gone.
    if (document.activeElement === document.body) page.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true })
  }, [])

  return <div className="ov-account-page" ref={page}>
    <div className="ov-account-grid">
      <div className="ov-account-title">
        {error && <LoadError error={error} onRetry={retry}/>}
        {!sentence && !error && <p className="ov-quiet" role="status">Loading…</p>}
        {sentence && <h1 className="ov-sentence">{sentence.before}{sentence.key && <span className="ov-key">{sentence.key}</span>}{sentence.after}</h1>}
        <p>{account.holder ? `${kind}, held by ${account.holder}` : kind}</p>
      </div>
      {list}
      <div className="ov-ledger">
        {data && account.opening_date.slice(0, 7) <= data.month && <>
          <p className="ov-phone-note">Balance under amount</p>
          <StatementTable statement={data} view="account"/>
        </>}
      </div>
    </div>
  </div>
}
