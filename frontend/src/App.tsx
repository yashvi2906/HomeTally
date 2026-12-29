import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import type { Account, ApiError, Deposit, Entry, Family, Member, Summary } from './api'
import { useAppearance } from './appearance'
import { OpenDialog, type DialogName } from './components/dialogs/OpenDialog'
import { Shell, type PageName } from './components/Shell'
import { currentMonth } from './months'
import { CurrentPage } from './pages/CurrentPage'
import { HomePage } from './pages/HomePage'

const MONTH_PAGES: PageName[] = ['Overview', 'Transactions', 'Accounts']
const messageOf = (error: unknown) => (error as Error).message

type Lists = { accounts: Account[]; entries: Entry[]; deposits: Deposit[]; summary: Summary; members: Member[] }

async function loadLists(familyId: string): Promise<Lists> {
  const path = '/groups/' + familyId
  const [accounts, entries, deposits, summary, members] = await Promise.all([
    api<Account[]>(path + '/accounts'),
    api<Entry[]>(path + '/transactions'),
    api<Deposit[]>(path + '/deposits'),
    api<Summary>(path + '/summary'),
    api<Member[]>(path + '/members'),
  ])
  return { accounts, entries, deposits, summary, members }
}

/** The list of families and the lists of the open one. Both are absent until they have loaded. */
function useFamilyData(familyId: string, onError: (message: string) => void) {
  const [families, setFamilies] = useState<Family[]>()
  const [lists, setLists] = useState<Lists>()
  const [version, setVersion] = useState(0)
  const latest = useRef(0)
  // The family on screen now: a reply can come long after the click that asked for this reload.
  const wanted = useRef(familyId)
  wanted.current = familyId

  async function refresh() {
    const turn = ++latest.current
    const family = wanted.current
    const nextFamilies = await api<Family[]>('/groups')
    const nextLists = family ? await loadLists(family) : undefined
    // A later request has started, perhaps for another family, so this answer is out of date.
    if (turn !== latest.current) return
    setFamilies(nextFamilies)
    setLists(nextLists)
    setVersion(now => now + 1)
  }
  useEffect(() => { refresh().catch(e => onError(messageOf(e))) }, [familyId])

  return { families, lists, version, refresh, clear: () => setLists(undefined) }
}

export function App() {
  const [appearance, changeAppearance] = useAppearance()
  const [familyId, setFamilyId] = useState('')
  const [page, setPage] = useState<PageName>('Overview')
  const [month, setMonth] = useState(() => currentMonth(new Date()))
  const [accountId, setAccountId] = useState<string>()
  const [dialog, setDialog] = useState<DialogName | ''>('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // One ID per opening of the entry dialog, so pressing Save again cannot post the entry twice.
  const entryId = useRef('')
  const { families, lists, version, refresh, clear } = useFamilyData(familyId, setError)
  const familyPath = '/groups/' + familyId

  const ready = families && (!familyId || lists)
  // Until the lists have loaded, the message is the way to try again, so it stays.
  const dismissError = () => { if (ready) setError('') }

  function openDialog(name: DialogName) {
    if (name === 'Entry') entryId.current = crypto.randomUUID()
    dismissError()
    setDialog(name)
  }

  function closeDialog() {
    setDialog('')
    dismissError()
  }

  function showFamily(id: string) {
    clear()
    setError('')
    setFamilyId(id)
    setPage('Overview')
    setMonth(currentMonth(new Date()))
    setAccountId(undefined)
  }

  function showPage(next: PageName) {
    dismissError()
    setPage(next)
  }

  function openAccount(id: string) {
    setAccountId(id)
    showPage('Accounts')
  }

  async function save(body: object) {
    if (!dialog) return
    setBusy(true)
    setError('')
    const paths = {
      Family: '/groups',
      Members: familyPath + '/members',
      Account: familyPath + '/accounts',
      Entry: familyPath + '/transactions',
      Deposit: familyPath + '/deposits',
    }
    try {
      await api(paths[dialog], body)
    } catch (e) {
      const message = messageOf(e)
      setError(message)
      if (dialog === 'Entry' && (e as ApiError).status === 409) {
        // The first save arrived. A new ID is given only once the list shows it, so a second entry is deliberate.
        await refresh()
          .then(() => {
            entryId.current = crypto.randomUUID()
            setError(message + ' Saving again adds a second entry.')
          })
          .catch(() => setError(message + ' The list could not be reloaded.'))
      } else {
        // The save may have arrived although its reply did not, so the lists show what is really stored.
        await refresh().catch(() => {})
      }
      setBusy(false)
      return
    }
    // Saved: the form is free at once, so that the next one is not held up by the reload.
    setBusy(false)
    setDialog('')
    if (dialog === 'Entry') setMonth((body as { date: string }).date.slice(0, 7))
    // The save has happened by now, so a failed reload must not read as a failed save.
    await refresh().catch(() => setError('Saved, but the screen could not be updated. Reload the page to see it.'))
  }

  async function cancel(id: string) {
    let refused = ''
    try {
      await api(familyPath + '/transactions/' + id + '/cancel', {})
    } catch (e) {
      refused = messageOf(e)
      setError(refused)
    }
    // Reloaded either way: the cancel may have arrived although its reply did not.
    await refresh().catch(() => { if (!refused) setError('Cancelled, but the screen could not be updated. Reload the page to see it.') })
  }

  return (
    <>
      <Shell familyName={familyId ? families?.find(family => family.id === familyId)?.name ?? '' : undefined}
        page={page} onPageChange={showPage} onShowFamilies={() => showFamily('')} onAddEntry={() => openDialog('Entry')}
        appearance={appearance} onAppearanceChange={changeAppearance}
        month={MONTH_PAGES.includes(page) ? month : undefined} onMonthChange={setMonth}>
        {error && !dialog && (
          <div role="alert" className="app-error">
            <p>{error}</p>
            {!ready && <button type="button" onClick={() => { setError(''); refresh().catch(e => setError(messageOf(e))) }}>Try again</button>}
            {ready && <button type="button" onClick={() => setError('')}>Close</button>}
          </div>
        )}
        {!ready && !error && <p className="app-loading" role="status">Loading…</p>}
        {families && !familyId && <HomePage families={families} onOpen={showFamily} onCreate={() => openDialog('Family')} />}
        {familyId && lists && (
          <CurrentPage {...lists} page={page} familyId={familyId} month={month} version={version} accountId={accountId}
            onOpenAccount={openAccount} onPage={showPage} onOpenDialog={openDialog} onCancel={cancel} />
        )}
      </Shell>
      {dialog && (
        <OpenDialog dialog={dialog} accounts={lists?.accounts ?? []} members={lists?.members ?? []} entryId={entryId}
          error={error} busy={busy} onClose={closeDialog} onSave={save} />
      )}
    </>
  )
}
