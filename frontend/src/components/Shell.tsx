import type { ReactNode } from 'react'
import type { Appearance } from '../appearance'
import { AppearanceMenu } from './AppearanceMenu'
import { Icon, type IconName } from './Icon'
import { MonthTabs } from './MonthTabs'
import { useMenu } from './useMenu'
import '../styles/shell.css'

export const PAGES = ['Overview', 'Transactions', 'Accounts', 'Fixed deposits', 'Members', 'Reports'] as const
export type PageName = typeof PAGES[number]

// On a phone the bottom bar holds these, and More holds the rest.
const BAR: { page: PageName; label: string; icon: IconName }[] = [
  { page: 'Overview', label: 'Overview', icon: 'overview' },
  { page: 'Transactions', label: 'Entries', icon: 'entries' },
  { page: 'Accounts', label: 'Accounts', icon: 'accounts' },
  { page: 'Reports', label: 'Reports', icon: 'reports' },
]
const MORE: PageName[] = ['Fixed deposits', 'Members']

export type ShellProps = {
  /** Leave out on the list of families: then there is only the logo, Appearance and the children. */
  familyName?: string
  page?: PageName
  onPageChange: (page: PageName) => void
  onShowFamilies: () => void
  onAddEntry: () => void
  appearance: Appearance
  onAppearanceChange: (change: Partial<Appearance>) => void
  /** Leave out on pages that do not use a month: then there are no month tabs. */
  month?: string
  onMonthChange?: (month: string) => void
  children: ReactNode
}

export function Shell(props: ShellProps) {
  const { familyName, page, onPageChange, month, onMonthChange } = props
  const inFamily = familyName !== undefined

  return <div className={inFamily ? 'shell-page in-family' : 'shell-page'}>
    <header className="shell-header">
      <strong className="shell-logo">HomeTally</strong>
      {inFamily && <button type="button" className="shell-family" aria-label={`${familyName}, all families`} title={`${familyName}: all families`} onClick={props.onShowFamilies}>
        <span>{familyName}</span>
      </button>}
      {inFamily && <nav className="shell-nav" aria-label="Main">
        {PAGES.map(name => <button key={name} type="button" aria-current={name === page ? 'page' : undefined} onClick={() => onPageChange(name)}>{name}</button>)}
      </nav>}
      <div className="shell-actions">
        <AppearanceMenu appearance={props.appearance} onAppearanceChange={props.onAppearanceChange}/>
        {inFamily && <button type="button" className="shell-add" onClick={props.onAddEntry}><Icon name="plus" size={18}/>Add entry</button>}
      </div>
    </header>
    {inFamily && month && onMonthChange && <MonthTabs month={month} onMonthChange={onMonthChange}/>}
    <main className="shell-sheet">{props.children}</main>
    {inFamily && <BottomBar page={page} onPageChange={onPageChange} onShowFamilies={props.onShowFamilies}/>}
  </div>
}

function BottomBar({ page, onPageChange, onShowFamilies }: Pick<ShellProps, 'page' | 'onPageChange' | 'onShowFamilies'>) {
  const more = useMenu()
  function choose(go: () => void) {
    more.close()
    go()
  }

  return <nav className="shell-bar" aria-label="Main">
    {BAR.map(item => <button key={item.page} type="button" aria-current={item.page === page ? 'page' : undefined} onClick={() => onPageChange(item.page)}>
      <Icon name={item.icon}/>{item.label}
    </button>)}
    <div className="shell-more" {...more.rootProps}>
      <button {...more.buttonProps} aria-current={page && MORE.includes(page) ? 'true' : undefined}><Icon name="more"/>More</button>
      {more.open && <div className="shell-menu shell-more-menu" role="group" aria-label="More">
        {MORE.map(name => <button key={name} type="button" aria-current={name === page ? 'page' : undefined} onClick={() => choose(() => onPageChange(name))}>{name}</button>)}
        <button type="button" onClick={() => choose(onShowFamilies)}>Families</button>
      </div>}
    </div>
  </nav>
}
