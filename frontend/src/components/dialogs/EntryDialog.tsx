import { useState } from 'react'
import type { Account, Member } from '../../api'
import { MemberSelect } from '../MemberSelect'
import { DialogFrame, type DialogProps } from './DialogFrame'
import { FIRST_DAY, today } from './today'

type Props = DialogProps & {
  accounts: Account[]
  members: Member[]
  /** A ref, read on each Save: App gives the form a new ID after a 409. */
  entryId: { readonly current: string }
}

export function EntryDialog({ accounts, members, entryId, onSave, ...frame }: Props) {
  const [kind, setKind] = useState('Expense')

  function save(fields: Record<string, FormDataEntryValue>) {
    const destination_id = fields.kind === 'Transfer' ? fields.destination_id : null
    onSave({ ...fields, id: entryId.current, destination_id })
  }

  return (
    <DialogFrame {...frame} title="Add entry" onSubmit={save}>
      <label>
        Type
        <select name="kind" value={kind} onChange={e => setKind(e.target.value)}>
          <option>Expense</option>
          <option>Income</option>
          <option>Transfer</option>
        </select>
      </label>
      <label>
        Description
        <input name="description" required maxLength={250} />
      </label>
      <label>
        Amount
        <input name="amount" type="number" min=".01" step=".01" required />
      </label>
      <label>
        Account
        <select name="account_id" required>
          <option value="">Select account</option>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.name} ({a.kind === 'CASH' ? 'Cash' : 'Bank'})</option>)}
        </select>
      </label>
      {kind === 'Transfer' && (
        <label>
          Destination
          <select name="destination_id" required>
            <option value="">Select destination</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      )}
      <label>
        Date
        <input name="date" type="date" min={FIRST_DAY} max={today()} defaultValue={today()} required />
      </label>
      <label>
        Category
        <input name="category" maxLength={120} />
      </label>
      <MemberSelect members={members} name="member_id" required
        label={kind === 'Income' ? 'Received by' : kind === 'Expense' ? 'Made by' : 'Responsible member'} />
      {!members.length && <p className="page-note">Add a member in the Members section first.</p>}
      {members.length > 0 && !accounts.length && <p className="page-note">Add a bank or cash account in the Accounts section first.</p>}
    </DialogFrame>
  )
}
