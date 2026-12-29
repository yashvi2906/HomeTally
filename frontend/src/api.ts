export type Family = { id: string; name: string }
export type Member = { id: string; name: string; email: string }
export type Account = { id: string; name: string; kind: string; balance: string; holder: string; opening_date: string }
export type Entry = {
  id: string
  description: string
  kind: string
  amount: string
  date: string
  status: string
  category: string
}
export type Deposit = {
  id: string
  bank: string
  principal: string
  rate: string
  maturity: string
  estimated_maturity: string
}
export type Summary = Record<string, string>
export type Report = {
  monthly: Record<string, { Income: string; Expense: string }>
  expense_categories: Record<string, string>
}
export type CategorySlice = { name: string; slot: number; amount: string; entries: { date: string; description: string; amount: string }[] }
export type MonthSummary = {
  month: string
  income: string
  expense: string
  kept: string
  income_by_member: { member: string; amount: string }[]
  categories: CategorySlice[]
}
export type StatementRow = {
  id: string
  date: string
  description: string
  category: string
  member: string
  kind: string
  in: string | null
  out: string | null
  moved: string | null
  balance: string
}
export type Statement = {
  month: string
  brought_forward: string
  closing: string
  change: string
  total_in: string
  total_out: string
  rows: StatementRow[]
}
export type ApiError = Error & { status?: number }

export const NO_REPLY = 'No reply from the server. Check that HomeTally is running, then try again.'
const noReply = () => { throw new Error(NO_REPLY) }

/** GET without a body, POST with one. A refused or lost request throws an ApiError whose message can be shown. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const options: RequestInit = body === undefined
    ? {}
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  const response = await fetch('/api/v1' + path, options).catch(noReply)
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}))
    // Vite's proxy answers an empty 502 when the server is not running.
    const unexplained = response.status >= 500 ? NO_REPLY : 'Request failed. Check the entered values.'
    const message = typeof failure.detail === 'string' ? failure.detail : unexplained
    throw Object.assign(new Error(message), { status: response.status })
  }
  return response.json().catch(noReply)
}
