import { DialogFrame, type DialogProps } from './DialogFrame'

export function FamilyDialog({ onSave, ...frame }: DialogProps) {
  return (
    <DialogFrame {...frame} title="Add family" onSubmit={onSave}>
      <label>
        Family name
        <input name="name" required maxLength={120} />
      </label>
    </DialogFrame>
  )
}
