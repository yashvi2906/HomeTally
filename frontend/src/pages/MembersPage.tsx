import type { Member } from '../api'
import { Icon } from '../components/Icon'
import '../styles/pages.css'

type Props = { members: Member[]; onAdd: () => void }

export function MembersPage({ members, onAdd }: Props) {
  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Members</h1>
        <button type="button" className="button button-main" onClick={onAdd}><Icon name="plus" size={18}/>Add members</button>
      </div>
      {members.length ? (
        <ul className="ruled">
          {members.map(member => (
            <li key={member.id}>
              <strong>{member.name}</strong>
              <span className="sub">{member.email}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-state">
          <p>No members yet. Add the people in this family before opening accounts or recording entries.</p>
        </div>
      )}
      <p className="page-note">This is a list of names for your records. Entries here do not create logins or send invitations.</p>
    </>
  )
}
