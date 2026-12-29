import type { Family } from '../api'
import { Icon } from '../components/Icon'
import '../styles/pages.css'

type Props = { families: Family[]; onOpen: (familyId: string) => void; onCreate: () => void }

export function HomePage({ families, onOpen, onCreate }: Props) {
  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Families</h1>
        <button type="button" className="button button-main" onClick={onCreate}><Icon name="plus" size={18}/>Add family</button>
      </div>
      {families.length ? (
        <ul className="ruled">
          {families.map(family => (
            <li className="ruled-action" key={family.id}>
              <button type="button" className="row-open" onClick={() => onOpen(family.id)}>
                {family.name}
                <svg aria-hidden="true" className="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7"/></svg>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-state">
          <p>No families yet. Add your family first, then its members, then their bank and cash accounts.</p>
        </div>
      )}
    </>
  )
}
