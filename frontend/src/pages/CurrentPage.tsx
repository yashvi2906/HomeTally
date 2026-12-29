import type { Account, Deposit, Entry, Member, Summary } from '../api'
import type { DialogName } from '../components/dialogs/OpenDialog'
import type { PageName } from '../components/Shell'
import { AccountsPage } from './AccountsPage'
import { DepositsPage } from './DepositsPage'
import { MembersPage } from './MembersPage'
import { OverviewPage } from './OverviewPage'
import { ReportsPage } from './ReportsPage'
import { TransactionsPage } from './TransactionsPage'

type Props = {
  page: PageName
  familyId: string
  month: string
  /** Grows with every reload of the lists, so that a page with its own data loads it again. */
  version: number
  members: Member[]
  accounts: Account[]
  entries: Entry[]
  deposits: Deposit[]
  summary: Summary
  accountId?: string
  onOpenAccount: (accountId: string) => void
  onPage: (page: PageName) => void
  onOpenDialog: (dialog: DialogName) => void
  onCancel: (entryId: string) => void
}

export function CurrentPage(props: Props) {
  const { page, familyId, month, version, members, accounts, deposits, summary, onOpenAccount, onPage, onOpenDialog } = props
  const shared = {
    familyId, month, version, accounts, deposits, onOpenAccount,
    onShowDeposits: () => onPage('Fixed deposits'),
    onAddAccount: () => onOpenDialog('Account'),
  }
  switch (page) {
    case 'Overview':
      return <OverviewPage {...shared} summary={summary} onShowEntries={() => onPage('Transactions')} />
    case 'Accounts': return <AccountsPage {...shared} accountId={props.accountId} />
    case 'Transactions':
      return <TransactionsPage entries={props.entries} month={month} onAdd={() => onOpenDialog('Entry')} onCancel={props.onCancel} />
    case 'Fixed deposits': return <DepositsPage deposits={deposits} onAdd={() => onOpenDialog('Deposit')} />
    case 'Members': return <MembersPage members={members} onAdd={() => onOpenDialog('Members')} />
    case 'Reports': return <ReportsPage familyId={familyId} members={members} version={version} />
  }
}
