import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

type Group = { id: string; name: string }
type Account = { id: string; name: string; kind: string; balance: string; holder: string }
type Tx = { id: string; description: string; kind: string; amount: string; date: string; status: string; category: string }
type Deposit = { id: string; bank: string; principal: string; rate: string; maturity: string; estimated_maturity: string }
type Summary = Record<string, string>
const rupees = (n: string | number | undefined) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n || 0))
const today = () => new Date().toLocaleDateString('en-CA')
async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch('/api/v1' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(typeof e.detail === 'string' ? e.detail : 'Request failed. Check the entered values.') }
  return r.json()
}
type Page = 'Home' | 'Overview' | 'Members' | 'Accounts' | 'Transactions' | 'Fixed deposits' | 'Reports'
const pages: Page[] = ['Home', 'Overview', 'Members', 'Accounts', 'Transactions', 'Fixed deposits', 'Reports']
const icons: Record<Page, string> = { Home: '⌂', Overview: '▦', Members: '♙', Accounts: '▤', Transactions: '⇄', 'Fixed deposits': '◈', Reports: '▥' }
type Member = { id: string; name: string; email: string }
function MemberSelect({ members, name, label, required = false }: {
  members: Member[]; name: string; label: string; required?: boolean
}) {
  return <label>{label}<select name={name} required={required} defaultValue="">
    <option value="" disabled={required}>{required ? 'Select a family member' : 'All members'}</option>
    {members.map(m => <option key={m.id} value={m.id}>{m.name} · {m.email}</option>)}
  </select></label>
}
type Report = { monthly: Record<string, { Income: string; Expense: string }>; expense_categories: Record<string, string> }
function App() {
  const [groups, setGroups] = useState<Group[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [memberRows, setMemberRows] = useState([{name:'', email:''}])
  const [gid, setGid] = useState('')
  const [page, setPage] = useState<Page>('Home')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<Tx[]>([])
  const [deposits, setDeposits] = useState<Deposit[]>([])
  const [summary, setSummary] = useState<Summary>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState('')
  const [search, setSearch] = useState('')
  const [report, setReport] = useState<Report>({monthly:{}, expense_categories:{}})
  const [range, setRange] = useState('')
  useEffect(() => {
    if (gid && page === 'Reports') api<Report>('/groups/'+gid+'/reports'+range).then(setReport).catch(e => setError(e.message))
  }, [gid, page, range])
  async function refresh() {
    const gs = await api<Group[]>('/groups')
    setGroups(gs)
    if (gid) {
      const p = '/groups/' + gid
      const [a,t,d,s,m] = await Promise.all([api<Account[]>(p+'/accounts'), api<Tx[]>(p+'/transactions'), api<Deposit[]>(p+'/deposits'), api<Summary>(p+'/summary'), api<Member[]>(p+'/members')])
      setAccounts(a); setTransactions(t); setDeposits(d); setSummary(s); setMembers(m)
    }
  }
  useEffect(() => { refresh().catch(e => setError(e.message)) }, [gid])
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('')
    const data = Object.fromEntries(new FormData(e.currentTarget))
    try {
      if (modal === 'Group') {
        await api<Group>('/groups', data); setPage('Home'); setGid('')
      } else {
        const p = '/groups/' + gid
        if (modal === 'Members') await api(p+'/members', { members: memberRows })
        if (modal === 'Account') await api(p+'/accounts', data)
        if (modal === 'Transaction') await api(p+'/transactions', { ...data, id: crypto.randomUUID(), destination_id: data.kind === 'Transfer' ? data.destination_id : null })
        if (modal === 'Deposit') await api(p+'/deposits', { ...data, frequency: Number(data.frequency) })
      }
      setModal(''); await refresh()
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  async function cancel(id: string) {
    if (!window.confirm('Cancel this transaction and reverse its balance impact?')) return
    try { await api('/groups/'+gid+'/transactions/'+id+'/cancel', {}); await refresh() }
    catch (e) { setError((e as Error).message) }
  }
  const [kind, setKind] = useState('Expense')
  function openGroup(id: string) {
    setGid(id); setPage('Overview'); setSearch(''); setRange('')
    setAccounts([]); setTransactions([]); setDeposits([]); setSummary({}); setMembers([])
  }
  function goHome() {
    setPage('Home'); setGid(''); setError('')
  }
  const visible = transactions.filter(t => (t.description+' '+t.category).toLowerCase().includes(search.toLowerCase()))
  const rows = (list: Tx[]) => <div className="tablewrap"><table><thead><tr><th>Description</th><th>Date</th><th>Type</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>{list.map(t => <tr key={t.id}><td><strong>{t.description}</strong><small>{t.category || '—'}</small></td><td>{t.date}</td><td><span className={'tag '+t.kind}>{t.kind}</span></td><td className={t.kind}>{rupees(t.amount)}</td><td>{t.status}</td><td>{t.status === 'Posted' && <button className="quiet" onClick={() => cancel(t.id)}>Cancel</button>}</td></tr>)}</tbody></table>{!list.length && <p className="empty">No transactions yet.</p>}</div>
  return <div className="shell">
    <aside><div className="brand"><span className="mark">H</span> HomeTally</div><div className="caption">FAMILY WORKSPACE</div>
      <nav>{pages.filter(p => p === 'Home' || gid).map(p => <button key={p} className={page===p?'selected':''} onClick={() => p === 'Home' ? goHome() : setPage(p)}><span className="navicon">{icons[p]}</span>{p}</button>)}</nav>
      <div className="sidefoot">Local workspace<br/><small>HomeTally · INR</small></div>
    </aside>
    <main><header><div><div className="eyebrow">HOMETALLY WORKSPACE</div><h1>{page}</h1></div><div className="groupselect">{page !== 'Home' && <select aria-label="Switch family" value={gid} onChange={e => openGroup(e.target.value)}><option value="" disabled>Select family</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}<button className="secondary" onClick={() => setModal('Group')}>+ Family</button></div></header>
      {error && <div role="alert" className="error">{error}<button onClick={() => setError('')}>×</button></div>}
      {page === 'Home' ? <>
        <p className="intro">Choose a family to open its financial workspace.</p>
        <section className="familyhero"><div className="eyebrow">YOUR WORKSPACES</div><h2>Family groups</h2><p>Keep your family finances organized in one place.</p></section>
        <section className="panel"><div className="sectionhead"><div><h2>Available families</h2><small>{groups.length} {groups.length === 1 ? 'group' : 'groups'}</small></div></div>
          {groups.length ? <div className="familygrid">{groups.map(g => <button className="familycard" key={g.id} onClick={() => openGroup(g.id)}>
            <span className="familyinitial">{g.name.slice(0,1).toUpperCase()}</span><span className="familyname">{g.name}<small>Family workspace</small></span><span className="familyarrow">→</span>
          </button>)}</div> : <div className="empty"><h2>No families yet</h2><p>Create a family to start tracking accounts and transactions.</p><button onClick={() => setModal('Group')}>Create family</button></div>}
        </section>
      </> : !gid ? null : <>
      {page === 'Overview' && <>
        <p className="intro">Your family finances at a glance.</p>
        <div className="hero"><div className="eyebrow">TOTAL FINANCIAL ASSETS</div><div className="total">{rupees(summary.assets)}</div><div>Bank balances, cash and fixed deposit principal</div></div>
        <div className="cards">{[['Bank balance','bank'],['Cash in hand','cash'],['FD principal','fd'],['Total income','income'],['Total expenses','expense']].map(([label,key]) => <article key={key}><small>{label}</small><h2>{rupees(summary[key])}</h2></article>)}</div>
        <section className="panel"><div className="sectionhead"><h2>Recent transactions</h2><button className="secondary" onClick={() => setPage('Transactions')}>View all</button></div>{rows(transactions.slice(0,10))}</section>
      </>}
      {page === 'Accounts' && <section className="panel"><div className="sectionhead"><h2>Bank and cash accounts</h2><button onClick={() => setModal('Account')}>+ Account</button></div><div className="cards">{accounts.map(a => <article key={a.id}><small>{a.kind} · {a.holder || 'Family'}</small><h2>{a.name}</h2><strong>{rupees(a.balance)}</strong></article>)}</div>{!accounts.length && <p className="empty">Add your first bank or cash account.</p>}</section>}
      {page === 'Members' && <section className="panel"><div className="sectionhead"><div><h2>Family members</h2><small>{members.length} listed</small></div><button onClick={() => { setMemberRows([{name:'',email:''}]); setError(''); setModal('Members') }}>+ Add members</button></div>
        <p className="intro">Local directory for testing. Entries do not create accounts or send invitations.</p>
        {members.length ? <div className="familygrid">{members.map(m => <article className="membercard" key={m.id}><span className="familyinitial">{m.name[0].toUpperCase()}</span><div><strong>{m.name}</strong><small>{m.email}</small></div></article>)}</div> : <p className="empty">No members listed yet.</p>}
      </section>}
      {page === 'Transactions' && <section className="panel"><div className="sectionhead"><h2>Transaction history</h2><button onClick={() => { setKind('Expense'); setModal('Transaction') }}>+ Transaction</button></div><input className="search" placeholder="Search description or category" value={search} onChange={e => setSearch(e.target.value)}/>{rows(visible)}</section>}
      {page === 'Fixed deposits' && <section className="panel"><div className="sectionhead"><h2>Deposit portfolio</h2><button onClick={() => setModal('Deposit')}>+ Deposit</button></div><div className="cards">{deposits.map(d => <article key={d.id}><small>{d.bank}</small><h2>{rupees(d.principal)}</h2><p>{d.rate}% · Matures {d.maturity}</p><small>Estimated maturity</small><strong>{rupees(d.estimated_maturity)}</strong></article>)}</div>{!deposits.length && <p className="empty">No fixed deposits recorded.</p>}</section>}
      {page === 'Reports' && <section className="panel"><div className="sectionhead"><h2>Financial reports</h2><a className="download" href={'/api/v1/groups/'+gid+'/reports.csv'+range}>Export CSV</a></div>
        <form className="filters" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const q = new URLSearchParams(); f.forEach((v,k) => { if(v) q.set(k,String(v)) }); setRange(q.size ? '?'+q.toString() : '') }}>
          <label>From <input type="date" name="start"/></label><label>To <input type="date" name="end"/></label><MemberSelect key={gid} members={members} name="member_id" label="Member"/><button>Apply filters</button>
        </form><h3>Monthly income and expenses</h3>
        {Object.entries(report.monthly).map(([month,v]) => <div className="reportrow" key={month}><strong>{month}</strong><div className="bars"><div className="bar income" style={{width: Math.max(1,Number(v.Income)/Math.max(Number(v.Income),Number(v.Expense),1)*100)+'%'}}/><small>Income {rupees(v.Income)}</small><div className="bar expense" style={{width: Math.max(1,Number(v.Expense)/Math.max(Number(v.Income),Number(v.Expense),1)*100)+'%'}}/><small>Expense {rupees(v.Expense)}</small></div></div>)}
        {!Object.keys(report.monthly).length && <p className="empty">No posted income or expenses in this range.</p>}
        <h3>Expense categories</h3>{Object.entries(report.expense_categories).map(([name,value]) => <p key={name}>{name} · {rupees(value)}</p>)}
      </section>}
      </>}
      <footer>HomeTally · Manually maintained records</footer>
    </main>
    {modal && <div className="overlay"><form className="dialog" onSubmit={submit}><div className="sectionhead"><h2>{'Add '+modal.toLowerCase()}</h2><button type="button" className="quiet" onClick={() => setModal('')}>×</button></div>
      {modal === 'Group' && <label>Family name<input name="name" required maxLength={120}/></label>}
      {modal === 'Members' && <>{memberRows.map((m,i) => <div className="memberrow" key={i}>
        <label>Member name<input required maxLength={120} value={m.name} onChange={e => setMemberRows(rows => rows.map((r,j) => j===i ? {...r,name:e.target.value} : r))}/></label>
        <label>Email address<input type="email" required maxLength={254} value={m.email} onChange={e => setMemberRows(rows => rows.map((r,j) => j===i ? {...r,email:e.target.value} : r))}/></label>
        {memberRows.length > 1 && <button type="button" className="quiet" onClick={() => setMemberRows(rows => rows.filter((_,j) => j!==i))}>Remove row</button>}
      </div>)}<button type="button" className="secondary" disabled={memberRows.length >= 100} onClick={() => setMemberRows(rows => [...rows,{name:'',email:''}])}>+ Another member</button></>}
      {modal === 'Account' && <><label>Account name<input name="name" required/></label><label>Type<select name="kind"><option>BANK</option><option>CASH</option></select></label><label>Opening balance<input name="opening" type="number" min="0" step=".01" required/></label><label>Opening date<input name="opening_date" type="date" defaultValue={today()} required/></label>
        <MemberSelect members={members} name="holder_member_id" label="Responsible member" required/>
        {!members.length && <p className="intro">Add a member in the Members section before opening an account.</p>}
      </>}
      {modal === 'Transaction' && <>
        <label>Type<select name="kind" value={kind} onChange={e => setKind(e.target.value)}><option>Expense</option><option>Income</option><option>Transfer</option></select></label>
        <label>Description<input name="description" required/></label><label>Amount<input name="amount" type="number" min=".01" step=".01" required/></label>
        <label>Account<select name="account_id" required><option value="">Select account</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name} ({a.kind})</option>)}</select></label>
        {kind === 'Transfer' && <label>Destination<select name="destination_id" required><option value="">Select destination</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
        <label>Date<input name="date" type="date" defaultValue={today()} required/></label><label>Category<input name="category"/></label>
        <MemberSelect members={members} name="member_id" label={kind === 'Income' ? 'Received by' : kind === 'Expense' ? 'Made by' : 'Responsible member'} required/>
        {!members.length && <p className="intro">Add a member in the Members section first.</p>}
      </>}
      {modal === 'Deposit' && <><label>Bank<input name="bank" required/></label><label>Principal<input name="principal" type="number" min=".01" step=".01" required/></label><label>Annual rate (%)<input name="rate" type="number" min="0" max="100" step=".0001" required/></label><label>Start date<input name="start" type="date" required/></label><label>Maturity date<input name="maturity" type="date" required/></label><label>Compounding<select name="frequency"><option value="4">Quarterly</option><option value="1">Yearly</option><option value="2">Half yearly</option><option value="12">Monthly</option></select></label></>}
      {error && <p className="error">{error}</p>}<button disabled={busy}>{busy?'Saving…':'Save'}</button>
    </form></div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
