import { useState } from 'react'
import { DialogFrame, type DialogProps } from './DialogFrame'

const MAX_ROWS = 100
const EMPTY_ROW = { name: '', email: '' }

export function MembersDialog({ onSave, ...frame }: DialogProps) {
  const [rows, setRows] = useState([EMPTY_ROW])
  const change = (index: number, patch: Partial<typeof EMPTY_ROW>) =>
    setRows(current => current.map((row, i) => i === index ? { ...row, ...patch } : row))
  const remove = (index: number) => setRows(current => current.filter((_, i) => i !== index))

  return (
    <DialogFrame {...frame} title="Add members" onSubmit={() => onSave({ members: rows })}>
      {rows.map((row, index) => (
        <div className="member-row" key={index}>
          <label>
            Member {index + 1} name
            <input required maxLength={120} value={row.name}
              onChange={e => change(index, { name: e.target.value })} />
          </label>
          <label>
            Member {index + 1} email
            <input type="email" required maxLength={254} value={row.email}
              onChange={e => change(index, { email: e.target.value })} />
          </label>
          {rows.length > 1 && (
            <button type="button" className="button-plain" onClick={() => remove(index)}>Remove member {index + 1}</button>
          )}
        </div>
      ))}
      <button type="button" className="button" disabled={rows.length >= MAX_ROWS}
        onClick={() => setRows(current => [...current, EMPTY_ROW])}>
        Another member
      </button>
    </DialogFrame>
  )
}
