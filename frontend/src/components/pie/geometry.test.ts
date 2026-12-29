import { describe, expect, test } from 'vitest'
import { labelFits, labelSpot, pieShapes, turnToFront, type PieShape, type PieView } from './geometry'

const TAU = Math.PI * 2
const HALF = Math.PI / 2
const RADIUS = 180
const DECEMBER = [57500, 32000, 18500, 14860, 6400, 5240, 4350, 3150]
const SHAPES_TO_TRY = [DECEMBER, [60, 40], [40, 60], [97, 3], [3, 97], [199, 1], [100]]
const TURNS = Array.from({ length: 201 }, (_, i) => -10 + i / 10)
// Screen heights in the view box at a tilt of 50 degrees, for a pie 42 high.
const TILT_50 = 50 * Math.PI / 180
const CENTRE_Y = (340 + 68 * Math.sin(TILT_50)) / 2
const AXIS_AT_TOP = CENTRE_Y - 42 * Math.sin(TILT_50)
const FRONT_OF_FLOOR = CENTRE_Y + RADIUS * Math.cos(TILT_50)

const flat = (values: number[]) => values.map(() => 0)
const view = (turn: number, tilt: number, lift: number[]): PieView => ({ turn, tilt, lift })
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const middle = (values: number[], slice: number) => (sum(values.slice(0, slice)) + values[slice] / 2) / sum(values) * TAU

type Point = [number, number]
/** Samples a path made of M, L, A and Z, following the SVG arc rules. */
function sample(d: string) {
  const outlines: Point[][] = []
  const sweeps: number[] = []
  let outline: Point[] = []
  for (const [, command, rest] of d.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
    const n = rest.trim().split(/[ ,]+/).filter(Boolean).map(Number)
    if (command === 'M') outlines.push(outline = [[n[0], n[1]]])
    if (command === 'L') outline.push([n[0], n[1]])
    if (command !== 'A') continue
    const [rx, ry, , large, sweep, x2, y2] = n
    const [x1, y1] = outline[outline.length - 1]
    if (x1 === x2 && y1 === y2) continue
    const px = (x1 - x2) / 2, py = (y1 - y2) / 2
    const top = rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px
    const scale = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, top / (rx * rx * py * py + ry * ry * px * px)))
    const qx = scale * rx * py / ry, qy = -scale * ry * px / rx
    const from = Math.atan2((py - qy) / ry, (px - qx) / rx)
    let delta = Math.atan2((-py - qy) / ry, (-px - qx) / rx) - from
    if (!sweep && delta > 0) delta -= TAU
    if (sweep && delta < 0) delta += TAU
    sweeps.push(Math.abs(delta))
    for (let i = 1; i <= 40; i++) {
      const at = from + delta * i / 40
      outline.push([qx + (x1 + x2) / 2 + rx * Math.cos(at), qy + (y1 + y2) / 2 + ry * Math.sin(at)])
    }
  }
  return { outlines, sweeps }
}

const area = (points: Point[]) => Math.abs(points.reduce((total, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length]
  return total + x * ny - nx * y
}, 0)) / 2

function inside([x, y]: Point, points: Point[]) {
  let within = false
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) within = !within
  })
  return within
}

const only = (shapes: PieShape[], slice: number, part: PieShape['part']) => shapes.filter(s => s.slice === slice && s.part === part)
function positions(shapes: PieShape[], slice: number) {
  const found = shapes.flatMap((s, i) => s.slice === slice ? [i] : [])
  expect(found.length).toBeGreaterThan(0)
  return found
}

describe('pieShapes', () => {
  test.each([DECEMBER, [60, 40], [97, 3], [1]])('the area of each top matches its share: %j', (...values) => {
    for (const turn of [0, 1.3, 2.9, 4.6]) for (const tilt of [35, 50, 65]) {
      const lift = values.map((_, i) => i ? 0 : 26)
      const shapes = pieShapes(values, view(turn, tilt, lift))
      const ellipse = Math.PI * RADIUS * RADIUS * Math.cos(tilt * Math.PI / 180)
      values.forEach((value, i) => {
        const tops = only(shapes, i, 'top')
        expect(tops).toHaveLength(1)
        const share = sample(tops[0].d).outlines.reduce((total, o) => total + area(o), 0) / ellipse * 100
        expect(Math.abs(share - value / sum(values) * 100)).toBeLessThan(0.2)
      })
    }
  })

  test('no path holds NaN or Infinity for any turn and tilt', () => {
    for (const values of SHAPES_TO_TRY) for (const turn of TURNS) for (const tilt of [35, 50, 65]) {
      const lift = values.map((_, i) => i === 0 ? 26 : i === 1 ? 11 : 0)
      const shapes = pieShapes(values, view(turn, tilt, lift))
      expect(shapes.length).toBeGreaterThan(0)
      for (const shape of shapes) expect(shape.d).not.toMatch(/NaN|Infinity/)
    }
  })

  test('every arc is at most a quarter turn', () => {
    for (const values of SHAPES_TO_TRY) for (const turn of TURNS) {
      const lift = values.map((_, i) => i ? 0 : 26)
      const sweeps = pieShapes(values, view(turn, 50, lift)).flatMap(s => sample(s.d).sweeps)
      expect(sweeps.length).toBeGreaterThan(0)
      expect(Math.max(...sweeps)).toBeLessThan(HALF + 0.01)
    }
  })

  test('the front wall covers exactly the front half, however large a slice is', () => {
    for (const values of SHAPES_TO_TRY) for (const turn of TURNS) {
      const walls = pieShapes(values, view(turn, 50, flat(values))).filter(s => s.part === 'wall')
      const swept = sum(walls.flatMap(s => sample(s.d).sweeps))
      // The wall's upper and lower edge each run half a turn.
      expect(Math.abs(swept - TAU)).toBeLessThan(0.02)
      // It hangs below the front edge: no higher than the axis at the top's height, no lower than the floor's front.
      const ys = walls.flatMap(s => sample(s.d).outlines.flat().map(([, y]) => y))
      expect(Math.min(...ys)).toBeGreaterThan(AXIS_AT_TOP - 0.1)
      expect(Math.max(...ys)).toBeLessThan(FRONT_OF_FLOOR + 0.1)
    }
  })

  test('a single slice of 100% has one top and one front wall, and no cut line', () => {
    for (const turn of TURNS) for (const lift of [0, 26]) {
      const shapes = pieShapes([100], view(turn, 50, [lift]))
      expect(shapes.map(s => s.part)).toEqual(['wall', 'top'])
      const [wall, top] = shapes
      expect(sample(wall.d).outlines).toHaveLength(1)
      expect(top.d).not.toContain('L')
    }
  })

  test('a raised side wall starts at the height of the raised neighbour', () => {
    const quarters = [25, 25, 25, 25]
    const rise = Math.sin(50 * Math.PI / 180)
    const height = (lift: number[]) => {
      // Slice 0 ends, and slice 1 starts, at 0.3 radians: slice 0's side there faces the viewer.
      const sides = only(pieShapes(quarters, view(0.3 - HALF, 50, lift)), 0, 'side')
      expect(sides).toHaveLength(1)
      const points = sample(sides[0].d).outlines[0]
      return points[0][1] - points[points.length - 1][1]
    }
    expect(height([26, 0, 0, 0])).toBeCloseTo(26 * rise, 0)
    expect(height([26, 11, 0, 0])).toBeCloseTo(15 * rise, 0)
  })

  test('a lifted slice never paints a side over a higher neighbour', () => {
    // Slice 1's starting side faces the viewer here, but slice 0 beside it is higher.
    const shapes = pieShapes([25, 25, 25, 25], view(HALF - 0.3, 50, [26, 11, 0, 0]))
    expect(only(shapes, 1, 'top')).toHaveLength(1)
    expect(only(shapes, 1, 'side')).toHaveLength(0)
  })

  test('raised slices are painted after the flat ones, back to front', () => {
    // Slice 0 is at the front and slice 2 at the back.
    const shapes = pieShapes([25, 25, 25, 25], view(Math.PI / 4, 50, [11, 0, 26, 0]))
    const flatOnes = [...positions(shapes, 1), ...positions(shapes, 3)]
    expect(Math.max(...flatOnes)).toBeLessThan(Math.min(...positions(shapes, 2)))
    expect(Math.max(...positions(shapes, 2))).toBeLessThan(Math.min(...positions(shapes, 0)))
  })

  test('a slice that reaches both front and back is painted under a higher one', () => {
    // 70% from 30 degrees covers the front and the back, around a 30% slice on the right.
    const low = pieShapes([70, 30], view(Math.PI / 6, 50, [11, 26]))
    expect(Math.max(...positions(low, 0))).toBeLessThan(Math.min(...positions(low, 1)))
    const high = pieShapes([70, 30], view(Math.PI / 6, 50, [26, 11]))
    expect(Math.max(...positions(high, 1))).toBeLessThan(Math.min(...positions(high, 0)))
  })
})

test('labelSpot lies on the top of its slice', () => {
  for (const turn of [0, 1.3, 2.9, 4.6]) {
    const state = view(turn, 50, [26, 0, 0, 0, 0, 0, 0, 0])
    const shapes = pieShapes(DECEMBER, state)
    for (const slice of [0, 1, 2, 3]) {
      const { x, y } = labelSpot(DECEMBER, state, slice)
      expect(inside([x, y], sample(only(shapes, slice, 'top')[0].d).outlines[0])).toBe(true)
    }
  }
})

describe('labelFits', () => {
  test('the four names of the approved mock-up fit where it rests', () => {
    const rest = view(turnToFront(DECEMBER, 0, 0) + 2.2 - HALF, 50, [26, 0, 0, 0, 0, 0, 0, 0])
    const names = ['Kept', 'Rent', 'School fees', 'Groceries']
    expect(names.map((name, slice) => labelFits(DECEMBER, rest, slice, name))).toEqual([true, true, true, true])
  })

  test('a name wider than its slice never fits, however the pie is turned', () => {
    const values = [40, 9, 9, 9, 33]
    for (const turn of TURNS) expect(labelFits(values, view(turn, 50, flat(values)), 1, "Children's school transport and tuition")).toBe(false)
  })

  test('capitals are counted wider than small letters', () => {
    const turnsThatFit = (name: string) => TURNS.filter(turn => labelFits([88, 12], view(turn, 50, [0, 0]), 1, name)).length
    expect(turnsThatFit('MAINTENANCE')).toBeLessThan(turnsThatFit('maintenance'))
  })

  test('a short name fits the one slice of a whole pie', () => {
    for (const turn of TURNS) expect(labelFits([100], view(turn, 50, [26]), 0, 'Rent')).toBe(true)
  })
})

test('turnToFront takes the shortest way and puts the middle of the slice at the front', () => {
  for (const values of [DECEMBER, [97, 3], [100]]) for (const from of TURNS) {
    values.forEach((_, slice) => {
      const turn = turnToFront(values, slice, from)
      expect(Math.abs(turn - from)).toBeLessThanOrEqual(Math.PI + 1e-9)
      expect(Math.sin(middle(values, slice) + turn)).toBeCloseTo(1, 9)
    })
  }
})
