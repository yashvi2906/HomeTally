import { DialogFrame, type DialogProps } from './DialogFrame'
import { FIRST_DAY, LAST_DEPOSIT_DAY } from './today'

export function DepositDialog({ onSave, ...frame }: DialogProps) {
  return (
    <DialogFrame {...frame} title="Add deposit"
      onSubmit={fields => onSave({ ...fields, frequency: Number(fields.frequency) })}>
      <label>
        Bank
        <input name="bank" required maxLength={120} />
      </label>
      <label>
        Principal
        <input name="principal" type="number" min=".01" step=".01" required />
      </label>
      <label>
        Annual rate (%)
        <input name="rate" type="number" min="0" max="100" step=".0001" required />
      </label>
      <label>
        Start date
        <input name="start" type="date" min={FIRST_DAY} max={LAST_DEPOSIT_DAY} required />
      </label>
      <label>
        Maturity date
        <input name="maturity" type="date" min={FIRST_DAY} max={LAST_DEPOSIT_DAY} required />
      </label>
      <label>
        Compounding
        <select name="frequency">
          <option value="4">Quarterly</option>
          <option value="1">Yearly</option>
          <option value="2">Half yearly</option>
          <option value="12">Monthly</option>
        </select>
      </label>
    </DialogFrame>
  )
}
