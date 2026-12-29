import { useEffect, useRef, useState } from 'react'

// A press on one of these moves focus by itself.
const CONTROLS = 'a[href], button, input, select, textarea, [tabindex]'

/**
 * A button that shows a panel. It closes on Escape, on a press outside and when focus lands outside.
 * The native popover does not close when focus leaves it, and placing it beside its button needs CSS anchor positioning.
 */
export function useMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  /** Closes and puts the keyboard back on the button. */
  function close() {
    setOpen(false)
    button.current?.focus({ preventScroll: true })
  }

  // On the document: WebKit leaves focus on the body after a button is clicked.
  useEffect(() => {
    if (!open) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    function press(event: PointerEvent) {
      if (root.current?.contains(event.target as Node)) return
      setOpen(false)
      // A mouse press on bare page drops focus to the body. Hand it back to the button, after the press has done that.
      if (event.pointerType === 'mouse' && !(event.target as Element).closest(CONTROLS)) setTimeout(close)
    }
    // Not the panel's blur: tabbing off the end of the page names no new target.
    function focus(event: FocusEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', press)
    document.addEventListener('focusin', focus)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('focusin', focus)
    }
  }, [open])

  return {
    open,
    close,
    rootProps: { ref: root },
    buttonProps: { ref: button, type: 'button' as const, 'aria-expanded': open, onClick: () => setOpen(was => !was) },
  }
}
