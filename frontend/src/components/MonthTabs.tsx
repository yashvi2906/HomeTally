import { useLayoutEffect, useRef, useState } from 'react'
import { TABS, addMonths, currentMonth, monthTab, monthWindow, windowEnd } from '../months'

// Room left beside the picked tab when the row scrolls to it, so its neighbour shows.
const EDGE = 12

export type MonthTabsProps = { month: string; onMonthChange: (month: string) => void }

export function MonthTabs({ month, onMonthChange }: MonthTabsProps) {
  const current = currentMonth(new Date())
  // Earlier and Later only browse. `end: null` is the current window, so it moves on when the calendar does.
  const [browsed, setBrowsed] = useState<{ month: string; end: string | null }>()
  // The tabs follow `month` again as soon as it changes.
  const end = browsed?.month === month ? browsed.end ?? current : windowEnd(month, current)
  const row = useRef<HTMLDivElement>(null)
  const earlier = useRef<HTMLButtonElement>(null)

  // On a narrow screen the months scroll: bring the picked one, at first the current one, into view.
  useLayoutEffect(() => {
    const align = () => {
      const box = row.current
      const tab = box?.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (!box || !tab) return
      box.scrollLeft = Math.min(tab.offsetLeft - EDGE, Math.max(box.scrollLeft, tab.offsetLeft + tab.offsetWidth + EDGE - box.clientWidth))
    }
    align()
    // The bundled font can arrive after this and widen the buttons, which narrows the row.
    document.fonts.ready.then(align)
    // So can a narrower window or a turned phone.
    const resized = new ResizeObserver(align)
    resized.observe(row.current!)
    return () => resized.disconnect()
  }, [month, end])

  function show(nextEnd: string, nextMonth = month) {
    setBrowsed({ month: nextMonth, end: nextEnd === current ? null : nextEnd })
  }
  function pick(tab: string) {
    show(end, tab)
    onMonthChange(tab)
  }
  function later() {
    const next = windowEnd(addMonths(end, TABS), current)
    show(next)
    // The Later button goes away at the current month, so the keyboard needs another place.
    if (next === current) earlier.current?.focus({ preventScroll: true })
  }

  return <div className="month-tabs" role="group" aria-label="Month">
    <button ref={earlier} type="button" className="month-step" aria-label="Earlier months" onClick={() => show(addMonths(end, -TABS))}>Earlier</button>
    {/* Only the months scroll, so Earlier and Later stay in reach. */}
    <div ref={row} className="month-row">
      {monthWindow(end).map(tab => <button key={tab} type="button" aria-pressed={tab === month} onClick={() => pick(tab)}>{monthTab(tab, current)}</button>)}
    </div>
    {end < current && <button type="button" className="month-step" aria-label="Later months" onClick={later}>Later</button>}
  </div>
}
