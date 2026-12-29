import type { Account, Deposit } from '../api'
import { rupees } from '../format'
import { shortDate } from '../sentences'

type Props = {
  accounts: Account[]
  deposits: Deposit[]
  selectedId?: string
  onOpenAccount: (accountId: string) => void
  onShowDeposits: () => void
}

/** Bank and cash accounts, then fixed deposits: everywhere the family's money is. */
export function AccountList({ accounts, deposits, selectedId, onOpenAccount, onShowDeposits }: Props) {
  return <ul className="ov-accounts">
    {accounts.map(account => <li key={account.id}>
      <button type="button" aria-current={account.id === selectedId || undefined} onClick={() => onOpenAccount(account.id)}>
        <span className="ov-two"><span className="ov-name">{account.name}</span><span className="ov-small">{account.holder || 'Family'}</span></span>
        <span className="amount">{rupees(account.balance)}</span>
      </button>
    </li>)}
    {deposits.map(deposit => <li key={deposit.id}>
      <button type="button" onClick={onShowDeposits}>
        <span className="ov-two"><span className="ov-name">{deposit.bank}</span><span className="ov-small">{Number(deposit.rate)}%, matures {shortDate(deposit.maturity, true)}</span></span>
        <span className="amount">{rupees(deposit.principal)}</span>
      </button>
    </li>)}
  </ul>
}
