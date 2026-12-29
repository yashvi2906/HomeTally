import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { rupees } from '../../format'
import { HOVER_LIFT, PICKED_LIFT, VIEW_BOX, labelFits, labelSpot, pieShapes, turnToFront, type PieShape, type PieView } from './geometry'
import './pie.css'

export type PieSlice = { name: string; slot: number; amount: string; note: string }
type Props = { heading: string; intro: string; slices: PieSlice[] }
// `start` is the view the drag began from; until the pointer has moved far enough there is no drag.
type Drag = { x: number; y: number; slice: number; start: { turn: number; tilt: number } | null }

const MIN_TILT = 35
const REST_TILT = 50
const MAX_TILT = 65
// Where the middle of the first slice rests: a little left of the front, as in the approved mock-up.
const REST_ANGLE = 2.2
const DRAG_FROM_PIXELS = 5
const TURN_PER_PIXEL = 0.0075
const TILT_PER_PIXEL = 0.2
const EASE_MS = 85
const FIRST_FRAME_MS = 16
const LONGEST_FRAME_MS = 50
// Closer to the goal than this, a value is set to it, so that the frames can stop.
const TURN_CLOSE = 0.002
const TILT_CLOSE = 0.1
const LIFT_CLOSE = 0.2
const NAME_BASELINE = 5
// The other slots have no label ink, and a thinner slice has no room for a name.
const NAMED_SLOTS = 4
const NAMED_FROM_SHARE = 0.08

const colour = (slot: number) => `var(--c${slot})`
const fill = (slot: number, part: PieShape['part']) => part === 'top' ? colour(slot) : `color-mix(in srgb, ${colour(slot)} 72%, #000)`
const sliceUnder = (target: EventTarget) => Number((target as Element).closest('[data-slice]')?.getAttribute('data-slice') ?? -1)
const sameView = (a: PieView, b: PieView) => a.turn === b.turn && a.tilt === b.tilt && a.lift.every((lift, i) => lift === b.lift[i])

/** One animation frame from `now` towards `goal`, covering `part` of the distance. */
function toward(now: PieView, goal: PieView, part: number): PieView {
  const step = (from: number, to: number, close: number) => Math.abs(to - from) > close ? from + (to - from) * part : to
  return {
    turn: step(now.turn, goal.turn, TURN_CLOSE),
    tilt: step(now.tilt, goal.tilt, TILT_CLOSE),
    lift: now.lift.map((lift, i) => step(lift, goal.lift[i], LIFT_CLOSE)),
  }
}

const detail = (slice: PieSlice) => <>
  <div className="pie-detail-title">{slice.name} <span className="pie-amount">{rupees(slice.amount)}</span></div>
  <div className="pie-detail-note">{slice.note}</div>
</>

/** The view on screen. It moves to the goal one frame at a time, and asks for no frame once it has arrived. */
function useEasedView(goal: { turn: number; tilt: number }, count: number, picked: number, over: number) {
  const target = () => ({ ...goal, lift: Array.from({ length: count }, (_, i) => i === picked ? PICKED_LIFT : i === over ? HOVER_LIFT : 0) })
  const [view, setView] = useState<PieView>(target)
  const lastFrame = useRef(0)

  useEffect(() => {
    const aim = target()
    if (sameView(view, aim)) {
      lastFrame.current = 0
      return
    }
    const frame = requestAnimationFrame(time => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const elapsed = lastFrame.current ? Math.min(time - lastFrame.current, LONGEST_FRAME_MS) : FIRST_FRAME_MS
      lastFrame.current = time
      setView(now => toward(now, aim, still ? 1 : 1 - Math.exp(-elapsed / EASE_MS)))
    })
    return () => cancelAnimationFrame(frame)
  }, [view, goal, count, picked, over])

  return [view, setView] as const
}

export function IncomePie(props: Props) {
  if (!props.slices.some(slice => Number(slice.amount) > 0)) return null
  // New figures start the pie afresh, so nothing can point at a slice that is gone.
  return <Pie key={JSON.stringify(props.slices)} {...props}/>
}

function Pie({ heading, intro, slices }: Props) {
  const values = slices.map(slice => Number(slice.amount))
  const total = values.reduce((sum, value) => sum + value, 0)
  const share = (i: number) => `${(values[i] / total * 100).toFixed(1)}%`
  const [picked, setPicked] = useState(0)
  const [over, setOver] = useState(-1)
  const [goal, setGoal] = useState(() => ({ turn: turnToFront(values, 0, 0) + REST_ANGLE - Math.PI / 2, tilt: REST_TILT }))
  const [view, setView] = useEasedView(goal, slices.length, picked, over)
  const drag = useRef<Drag | null>(null)

  function choose(slice: number) {
    setPicked(slice)
    setGoal(now => ({ ...now, turn: turnToFront(values, slice, now.turn) }))
  }
  // Without this WebKit selects text while dragging, and the next drag moves that selection and ends the pointer events.
  function keepTextUnselected(event: MouseEvent) {
    event.preventDefault()
  }
  function leave() {
    if (!drag.current) setOver(-1)
  }
  function press(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0) return
    drag.current = { x: event.clientX, y: event.clientY, slice: sliceUnder(event.target), start: null }
    // So that the release arrives here even when the pointer has left the pie.
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary) return
    const byMouse = event.pointerType === 'mouse'
    // A release can still be lost, by switching window with the button held.
    if (!event.buttons) drag.current = null
    const from = drag.current
    if (!from) {
      if (byMouse) setOver(sliceUnder(event.target))
      return
    }
    const across = event.clientX - from.x, down = event.clientY - from.y
    if (!from.start) {
      if (Math.hypot(across, down) < DRAG_FROM_PIXELS) return
      // A finger or pen moving up or down is scrolling the page. The browser reports a few moves before it takes over.
      if (!byMouse && Math.abs(down) > Math.abs(across)) {
        drag.current = null
        return
      }
      // The pie may have turned on while the pointer was held, so the drag starts from what is on screen now.
      from.start = { turn: view.turn, tilt: view.tilt }
    }
    const tilt = Math.min(MAX_TILT, Math.max(MIN_TILT, from.start.tilt - down * TILT_PER_PIXEL))
    const next = { turn: from.start.turn - across * TURN_PER_PIXEL, tilt }
    setGoal(next)
    setView(now => ({ ...now, ...next }))
  }
  function release(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary) return
    const from = drag.current
    drag.current = null
    if (from && !from.start && from.slice >= 0) choose(from.slice)
  }

  const shown = slices[over >= 0 ? over : picked]
  return <div className="pie">
    <div className="pie-figure">
      <svg viewBox={VIEW_BOX} role="img" aria-label={`3D pie: ${slices.map((slice, i) => `${slice.name} ${share(i)}`).join(', ')}`}
        onMouseDown={keepTextUnselected} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={event => { if (event.isPrimary) drag.current = null }} onPointerLeave={leave}>
        {pieShapes(values, view).map((shape, order) => <path key={order} className="pie-shape" data-slice={shape.slice} data-part={shape.part}
          d={shape.d} style={{ fill: fill(slices[shape.slice].slot, shape.part) }}/>)}
        {slices.map((slice, i) => {
          // A name that does not fit its slice is left to the list beside the pie.
          if (slice.slot >= NAMED_SLOTS || values[i] < total * NAMED_FROM_SHARE || !labelFits(values, view, i, slice.name)) return null
          const { x, y } = labelSpot(values, view, i)
          return <text key={i} className="pie-name" x={x.toFixed(1)} y={(y + NAME_BASELINE).toFixed(1)} style={{ fill: `var(--c${slice.slot}-ink)` }}>{slice.name}</text>
        })}
      </svg>
      <div className="pie-details">
        {/* Hidden copies keep the box as tall as the longest detail, so nothing moves under a resting pointer. */}
        {slices.map((slice, i) => <div key={i} className="pie-sizer" aria-hidden="true">{detail(slice)}</div>)}
        <div className="pie-detail" aria-live="polite" aria-atomic="true">{detail(shown)}</div>
      </div>
    </div>
    <div className="pie-key">
      <h2>{heading}</h2>
      <p>{intro}</p>
      <div className="pie-list">
        {slices.map((slice, i) => <button key={i} type="button" className="pie-row" aria-pressed={i === picked} data-over={i === over}
          onClick={() => choose(i)} onPointerEnter={() => setOver(i)} onPointerLeave={leave}>
          <span className="pie-swatch" style={{ background: colour(slice.slot) }}/>
          <span className="pie-row-name">{slice.name}</span>
          <span className="pie-share">{share(i)}</span>
          <span className="pie-amount">{rupees(slice.amount)}</span>
        </button>)}
      </div>
    </div>
  </div>
}
