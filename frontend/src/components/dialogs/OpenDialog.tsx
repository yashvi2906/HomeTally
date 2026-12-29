import type { Account, Member } from '../../api'
import { AccountDialog } from './AccountDialog'
import { DepositDialog } from './DepositDialog'
import type { DialogProps } from './DialogFrame'
import { EntryDialog } from './EntryDialog'
import { FamilyDialog } from './FamilyDialog'
import { MembersDialog } from './MembersDialog'

export type DialogName = 'Family' | 'Members' | 'Account' | 'Entry' | 'Deposit'

type Props = DialogProps & {
  dialog: DialogName
  accounts: Account[]
  members: Member[]
  entryId: { readonly current: string }
}

export function OpenDialog({ dialog, accounts, members, entryId, ...frame }: Props) {
  switch (dialog) {
    case 'Family': return <FamilyDialog {...frame} />
    case 'Members': return <MembersDialog {...frame} />
    case 'Account': return <AccountDialog {...frame} members={members} />
    case 'Entry': return <EntryDialog {...frame} accounts={accounts} members={members} entryId={entryId} />
    case 'Deposit': return <DepositDialog {...frame} />
  }
}
