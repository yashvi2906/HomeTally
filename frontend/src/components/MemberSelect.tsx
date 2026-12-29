import type { Member } from '../api'

type Props = { members: Member[]; name: string; label: string; required?: boolean }

export function MemberSelect({ members, name, label, required = false }: Props) {
  return (
    <label>
      {label}
      <select name={name} required={required} defaultValue="">
        <option value="" disabled={required}>{required ? 'Select a family member' : 'All members'}</option>
        {members.map(member => <option key={member.id} value={member.id}>{member.name} · {member.email}</option>)}
      </select>
    </label>
  )
}
