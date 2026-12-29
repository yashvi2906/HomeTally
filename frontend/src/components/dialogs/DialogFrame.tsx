import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import '../../styles/pages.css'

export type DialogProps = {
  error: string
  busy: boolean
  onClose: () => void
  /** Posts the body. App then closes the dialog and reloads, or passes back the error. */
  onSave: (body: object) => void
}

type Props = Omit<DialogProps, 'onSave'> & {
  /** Names the action: it is the heading and the save button. */
  title: string
  /** Gets the values of the named fields. */
  onSubmit: (fields: Record<string, FormDataEntryValue>) => void
  children: ReactNode
}

export function DialogFrame({ title, error, busy, onClose, onSubmit, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [blank, setBlank] = useState('')

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLElement>('input, select')?.focus()
    return () => { element.close(); opener?.focus() }
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    // "required" lets spaces through, and the server refuses them without saying which field.
    const empty = [...form.querySelectorAll<HTMLInputElement>('input[required]')].find(input => !input.value.trim())
    if (empty) {
      setBlank(`${empty.labels?.[0]?.textContent} is empty. Type something other than spaces.`)
      empty.focus()
      return
    }
    setBlank('')
    onSubmit(Object.fromEntries(new FormData(form)))
  }

  const message = blank || error

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="dialog-title"
      // Escape: React decides whether the dialog goes, so that it cannot close during a save.
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      // A browser may close it anyway on a second Escape.
      onClose={() => { if (dialog.current?.open === false) { if (busy) dialog.current.showModal(); else onClose() } }}>
      <form onSubmit={submit} onInput={() => setBlank('')}>
        <div className="dialog-head">
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="dialog-close" aria-label="Close" disabled={busy} onClick={onClose}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        <div className="dialog-foot">
          {message && <p role="alert" className="alert">{message}</p>}
          <button className="button button-main" disabled={busy}>{busy ? 'Saving…' : title}</button>
        </div>
      </form>
    </dialog>
  )
}
