import type { Member } from '../../api'
import { MemberSelect } from '../MemberSelect'
import { DialogFrame, type DialogProps } from './DialogFrame'
import { FIRST_DAY, today } from './today'

type Props = DialogProps & { members: Member[] }

export function AccountDialog({ members, onSave, ...frame }: Props) {
  return (
    <DialogFrame {...frame} title="Add account" onSubmit={onSave}>
      <label>
        Account name
        <input name="name" required maxLength={120} />
      </label>
      <label>
        Type
        <select name="kind">
          <option value="BANK">Bank</option>
          <option value="CASH">Cash</option>
        </select>
      </label>
      <label>
        Opening balance
        <input name="opening" type="number" min="0" step=".01" required />
      </label>
      <label>
        Opening date
        <input name="opening_date" type="date" min={FIRST_DAY} max={today()} defaultValue={today()} required />
      </label>
      <MemberSelect members={members} name="holder_member_id" label="Responsible member" required />
      {!members.length && <p className="page-note">Add a member in the Members section before opening an account.</p>}
    </DialogFrame>
  )
}
