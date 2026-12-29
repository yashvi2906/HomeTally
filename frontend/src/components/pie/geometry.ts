// Angles are in radians and run clockwise on screen from 3 o'clock, so a quarter turn faces the viewer.
export type PieView = { turn: number; tilt: number; lift: number[] }
export type PieShape = { slice: number; part: 'wall' | 'side' | 'top'; d: string }

export const PICKED_LIFT = 26
export const HOVER_LIFT = 11
const RADIUS = 180
const HEIGHT = 42
const CENTRE_X = 200
const VIEW_HEIGHT = 340
export const VIEW_BOX = `0 0 ${CENTRE_X * 2} ${VIEW_HEIGHT}`
const LABEL_RADIUS = RADIUS * 0.73
// IBM Plex Sans semibold at 14 view-box units averages about this much per character; capitals are wider.
const LETTER_WIDTH = 7.3
const CAPITAL_WIDTH = 9.2

const QUARTER = Math.PI / 2
const TAU = Math.PI * 2
const FRONT = QUARTER
const RAISED_FROM = 0.3
const THINNEST_WALL = 0.002

function sliceAngles(values: number[], turn: number): [number, number][] {
  const total = values.reduce((sum, value) => sum + value, 0)
  let before = 0
  return values.map(value => {
    const start = turn + before / total * TAU
    before += value
    return [start, turn + before / total * TAU]
  })
}

function camera(tilt: number) {
  const radians = tilt * Math.PI / 180
  const flat = Math.cos(radians), rise = Math.sin(radians)
  const centreY = (VIEW_HEIGHT + (HEIGHT + PICKED_LIFT) * rise) / 2
  const point = (angle: number, z: number, radius: number) => ({
    x: CENTRE_X + radius * Math.cos(angle),
    y: centreY + radius * Math.sin(angle) * flat - z * rise,
  })
  return { flat, point }
}

const nameWidth = (name: string) => [...name].reduce((width, letter) => width + (/[A-Z]/.test(letter) ? CAPITAL_WIDTH : LETTER_WIDTH), 0)
const withinTurn = (angle: number) => ((angle % TAU) + TAU) % TAU
const fromFront = (angle: number) => Math.min(withinTurn(angle - FRONT), withinTurn(FRONT - angle))

/** The shapes of the pie, in the order to paint them: flat slices first, then raised ones from back to front. */
export function pieShapes(values: number[], view: PieView): PieShape[] {
  const angles = sliceAngles(values, view.turn)
  const { flat, point } = camera(view.tilt)
  const count = values.length
  const raised = (i: number) => view.lift[i] > RAISED_FROM
  const height = (i: number) => raised(i) ? HEIGHT + view.lift[i] : HEIGHT
  const isWhole = (i: number) => angles[i][1] - angles[i][0] > TAU - 1e-9

  const at = (angle: number, z: number, radius = RADIUS) => {
    const { x, y } = point(angle, z, radius)
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  }
  // Arcs of at most a quarter turn: a longer one is ambiguous, and a whole circle would vanish.
  const curve = (from: number, to: number, z: number) => {
    const steps = Math.max(1, Math.ceil(Math.abs(to - from) / QUARTER))
    const radii = `${RADIUS} ${(RADIUS * flat).toFixed(1)} 0 0 ${to > from ? 1 : 0}`
    return Array.from({ length: steps }, (_, i) => `A${radii} ${at(from + (to - from) * (i + 1) / steps, z)}`).join('')
  }
  const top = (i: number): PieShape => {
    const [start, end] = angles[i], z = height(i)
    const opening = isWhole(i) ? `M${at(start, z)}` : `M${at(start, z, 0)}L${at(start, z)}`
    return { slice: i, part: 'top', d: `${opening}${curve(start, end, z)}Z` }
  }
  // Only the half of the outer wall that faces the viewer shows. A wide slice can show it at both ends.
  const wall = (i: number): PieShape[] => {
    const [start, end] = angles[i], z = height(i)
    const lap = Math.floor(start / TAU) * TAU
    const pieces = isWhole(i) ? [[0, Math.PI]] : [lap, lap + TAU]
      .map(front => [Math.max(start, front), Math.min(end, front + Math.PI)])
      .filter(([from, to]) => to - from > THINNEST_WALL)
    const d = pieces.map(([from, to]) => `M${at(from, z)}${curve(from, to, z)}L${at(to, 0)}${curve(to, from, 0)}Z`).join('')
    return d ? [{ slice: i, part: 'wall', d }] : []
  }
  // A cut face shows only above the neighbour that shares it, and only when it is turned to the viewer.
  const side = (i: number, angle: number, neighbour: number, facing: boolean): PieShape[] => {
    const from = height(neighbour), to = height(i)
    if (!facing || to <= from) return []
    return [{ slice: i, part: 'side', d: `M${at(angle, from, 0)}L${at(angle, from)}L${at(angle, to)}L${at(angle, to, 0)}Z` }]
  }
  const sides = (i: number) => {
    const [start, end] = angles[i]
    return [
      ...side(i, start, (i + count - 1) % count, Math.cos(start) < 0),
      ...side(i, end, (i + 1) % count, Math.cos(end) > 0),
    ]
  }

  const all = values.map((_, i) => i)
  const lying = all.filter(i => !raised(i))
  const standing = all.filter(raised)
  const tallest = Math.max(...standing.map(height))
  const covers = (i: number, angle: number) => withinTurn(angle - angles[i][0]) <= angles[i][1] - angles[i][0]
  // Larger is nearer. A slice that reaches front and back is both, so its height has to decide.
  // shortcut: with three or more slices easing at once, such a slice that is not the tallest is painted under
  // lower ones too, for a few frames. Splitting it at the front would fix that, if it is ever seen.
  const nearness = (i: number) => {
    const front = covers(i, FRONT), back = covers(i, -FRONT)
    if (front && back) return height(i) >= tallest ? 10 : -10
    if (front) return 5
    if (back) return -5
    return -Math.min(...angles[i].map(fromFront))
  }

  return [
    ...lying.flatMap(wall),
    ...lying.map(top),
    ...standing.sort((a, b) => nearness(a) - nearness(b)).flatMap(i => [...sides(i), ...wall(i), top(i)]),
  ]
}

/** Where a slice's name goes on its top. */
export function labelSpot(values: number[], view: PieView, slice: number): { x: number; y: number } {
  const [start, end] = sliceAngles(values, view.turn)[slice]
  return camera(view.tilt).point((start + end) / 2, HEIGHT + view.lift[slice], LABEL_RADIUS)
}

/** Whether both ends of the name stay on the slice's top, so it neither leaves the pie nor covers a neighbour. */
export function labelFits(values: number[], view: PieView, slice: number, name: string): boolean {
  const [start, end] = sliceAngles(values, view.turn)[slice]
  const { flat, point } = camera(view.tilt)
  const spot = labelSpot(values, view, slice)
  const centre = point(0, HEIGHT + view.lift[slice], 0)
  const half = nameWidth(name) / 2
  return [spot.x - half, spot.x + half].every(x => {
    // Back to the pie's own plane, where the slice is a plain circular sector.
    const across = x - centre.x, down = (spot.y - centre.y) / flat
    return Math.hypot(across, down) <= RADIUS && withinTurn(Math.atan2(down, across) - start) <= end - start
  })
}

/** The turn that brings the middle of a slice to the front, at most half a turn away from `from`. */
export function turnToFront(values: number[], slice: number, from: number): number {
  const [start, end] = sliceAngles(values, 0)[slice]
  const turn = FRONT - (start + end) / 2 - from
  return from + turn - Math.round(turn / TAU) * TAU
}
