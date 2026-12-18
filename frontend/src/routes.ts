import campus from './campus.json' with { type: 'json' }

import stairs from './stairs.json' with { type: 'json' }
type XY = number[]
type Node = {
  xy: XY
  floor: number
  edges: Map<Node, number>
  labels: string[]
}
type Door = { node: Node; outside: XY }
const graph = new Map<string, Node>()
const doors = new Map<string, Door[]>()
const distance = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
const angle = (a: XY, b: XY) => Math.atan2(b[1] - a[1], b[0] - a[0])

function vertex(floor: number, xy: XY) {
  const key = [floor, ...xy].join()
  if (!graph.has(key))
    graph.set(key, { xy, floor, edges: new Map(), labels: [] })
  return graph.get(key)!
}
function link(a: Node, b: Node, cost = distance(a.xy, b.xy)) {
  if (a === b) return
  a.edges.set(b, cost)
  b.edges.set(a, cost)
}

// Split each centerline at every projected doorway so nearby rooms share a hall.
campus.forEach(({ segments, doors: entries }, floor) => {
  const lines = segments.map((line) => line.map((p) => vertex(floor, p)))
  for (const { segment, landing } of stairs) {
    if (segment < 0) continue
    const line = lines[segment]
    const stop = vertex(floor, landing)
    if (!line.includes(stop)) line.push(stop)
  }
  for (const [code, data] of Object.entries(entries)) {
    const portals: Door[] = []
    for (const [index, p, outside] of data as [number, XY, XY][]) {
      const node = vertex(floor, p)
      node.labels.push(code)
      lines[index].push(node)
      portals.push({ node, outside })
    }
    doors.set(code, portals)
  }
  for (const line of lines) {
    const start = line[0].xy
    line.sort((a, b) => distance(a.xy, start) - distance(b.xy, start))
    line.slice(1).forEach((b, i) => link(line[i], b))
  }
})
const entrance = 'Main entrance'
const front = [0, 11.51]
doors.set(entrance, [{ node: vertex(0, front), outside: [0, 1.54] }])
for (const { landing: p } of stairs) link(vertex(0, p), vertex(1, p), 12)

// The school map limits media center entry to its front door.
// Keep optional links off the ordinary hall network.
const mediaNodes = new Set<Node>()
const media = stairs.find((s) => s.name === 'media center')!
for (const [floor, room] of ['Media center', 'Mezzanine'].entries()) {
  const landing = vertex(floor, media.landing)
  mediaNodes.add(landing)
  link(doors.get(room)![0].node, landing)
}
export const rooms = [...doors.keys()].sort()
export function resolve(input: string) {
  const code = input
    .trim()
    .toUpperCase()
    .replace(/^([A-Z])-([0-9])/, '$1$2')
    .replace(/^([A-Z])(\d)$/, '$10$2')
  return rooms.find((r) => r.toUpperCase() === code)
}
// GYM4 is a section assignment. It does not identify a separate door.
export function location(room: string) {
  return /^GYM[ -]?\d*$/i.test(room.trim()) ? 'Gymnasium' : resolve(room)
}

// Use one point just inside the doorway in all three drawings. The kit
// encodes both wall positions and 1 m direction vectors as "outside".
export function doorway(hall: XY, outside: XY) {
  const len = distance(hall, outside)
  if (!len || len > 4) return outside
  const depth = Math.max(2.55, len + 0.35)
  return hall.map((v, k) => v + ((outside[k] - v) * depth) / len)
}

function shortest(start: Node, end: Node, allowMedia: boolean) {
  const prev = new Map<Node, Node>()
  const costs = new Map([[start, 0]])
  const queue = new Set([start])
  while (queue.size) {
    const a = [...queue].reduce((best, n) =>
      costs.get(n)! < costs.get(best)! ? n : best,
    )
    if (a === end) {
      const path = [a]
      while (prev.has(path[0])) path.unshift(prev.get(path[0])!)
      return { path, cost: costs.get(a)! }
    }
    queue.delete(a)
    for (const [b, cost] of a.edges) {
      if (!allowMedia && mediaNodes.has(b)) continue
      const next = costs.get(a)! + cost
      if (next < (costs.get(b) ?? Infinity)) {
        prev.set(b, a)
        costs.set(b, next)
        queue.add(b)
      }
    }
  }
  return { path: [], cost: Infinity }
}

function turn(from: number, to: number) {
  const delta =
    (Math.atan2(Math.sin(to - from), Math.cos(to - from)) * 180) / Math.PI
  if (Math.abs(delta) < 20) return 'Continue straight'
  if (Math.abs(delta) > 155) return 'Turn around'
  return (
    (Math.abs(delta) < 70 ? 'Bear ' : 'Turn ') + (delta > 0 ? 'left' : 'right')
  )
}
export type Step = {
  room?: string
  text: string
  floor: number
  a: XY
  b: XY
  heading: number
  kind: 'walk' | 'stairs' | 'orient' | 'arrive' | 'stay' | 'exit'
}
export function directions(from: string, to: string, allowMedia = false) {
  return trace(from, to, allowMedia)
    .filter((s) => !s.text.startsWith('Exit '))
    .map((s) => s.text)
}
export function trace(from: string, to: string, allowMedia = false): Step[] {
  const starts = doors.get(from),
    ends = doors.get(to)
  if (!starts || !ends) return []
  if (from === to) {
    const { node, outside } = starts[0]
    return [
      {
        text: 'Stay in ' + to + '.',
        kind: 'stay',
        room: to,
        a: doorway(node.xy, outside),
        b: doorway(node.xy, outside),
        heading: 0,
        floor: node.floor,
      },
    ]
  }
  const [{ start, end, path }] = starts
    .flatMap((start) =>
      ends.map((end) => ({
        start,
        end,
        ...shortest(start.node, end.node, allowMedia),
      })),
    )
    .sort((a, b) => a.cost - b.cost)
  if (!path.length) return []
  // Both endpoints are already inside the media center or its mezzanine.
  // Avoid telling students to leave through the very door they just entered.
  if (path.some((node) => mediaNodes.has(node))) {
    const up = start.node.floor === 0
    const a = start.node.xy,
      b = end.node.xy
    const p = media.landing
    const enter = angle(a, p),
      leave = angle(p, b)
    return [
      {
        kind: 'walk',
        floor: start.node.floor,
        a,
        b: p,
        heading: enter,
        text: 'From the front doorway, walk along the left side toward the media center stairs (~12 m).',
      },
      {
        kind: 'stairs',
        floor: start.node.floor,
        a: p,
        b: p,
        heading: enter,
        text:
          'Take the media center stairs ' +
          (up ? 'up to the mezzanine.' : 'down to the media center.'),
      },
      {
        kind: 'walk',
        floor: end.node.floor,
        a: p,
        b,
        heading: leave,
        text: 'Follow the edge of the atrium toward the front doorway (~12 m).',
      },
      {
        kind: 'arrive',
        room: to,
        floor: end.node.floor,
        a: b,
        b: end.outside,
        heading: leave,
        text: 'You’re in the ' + to.toLowerCase() + '.',
      },
    ]
  }
  const steps: Step[] = []
  let heading = angle(start.outside, start.node.xy)
  function add(kind: Step['kind'], floor: number, a: XY, b: XY, text: string) {
    steps.push({
      kind,
      floor,
      a,
      b,
      text,
      heading,
      room: kind === 'exit' ? from : kind === 'arrive' ? to : undefined,
    })
  }
  add(
    'exit',
    start.node.floor,
    start.outside,
    start.node.xy,
    from === entrance
      ? 'Walk in to the first hallway.'
      : 'Exit ' + from + ' into the hall.',
  )
  // Identify large-room exits by the hall they serve, not the nearest
  // model object (which may be an unnumbered closet or the wrong exit).
  if (from === 'Gymnasium') {
    steps[0].text = 'Leave the gym through the doors facing the cafeteria.'
  } else if (from === 'Cafeteria') {
    const side = start.outside[0] < -56.6 ? 'auditorium' : 'D-wing'
    steps[0].text = 'Leave the cafeteria on the ' + side + ' side.'
  } else if (from === 'Auditorium') {
    steps[0].text = 'Use the auditorium exit closest to the cafeteria.'
  }
  for (let i = 0; i < path.length - 1;) {
    const a = path[i],
      b = path[i + 1]
    if (a.floor !== b.floor) {
      const {
        name,
        heading: degrees,
        orientation,
      } = stairs.find((stair) => distance(stair.landing, a.xy) < 0.001)!
      add(
        'stairs',
        a.floor,
        a.xy,
        a.xy,
        'Take the ' +
          name +
          ' stairs ' +
          (b.floor ? 'up to the upper' : 'down to the ground') +
          ' floor.',
      )
      // Orient the walker by the stair opening, independent of flight direction.
      heading = (degrees * Math.PI) / 180
      add('orient', b.floor, b.xy, b.xy, orientation)
      i++
      continue
    }
    const direction = angle(a.xy, b.xy)
    let j = i + 1
    while (
      j + 1 < path.length &&
      path[j + 1].floor === a.floor &&
      turn(direction, angle(path[j].xy, path[j + 1].xy)) === 'Continue straight'
    )
      j++
    const landmark = path
      .slice(i + 1, j)
      .flatMap((n) => n.labels)
      .find((n) => n !== to && n !== from)
    const meters = Math.max(1, Math.round(distance(a.xy, path[j].xy)))
    add(
      'walk',
      a.floor,
      a.xy,
      path[j].xy,
      turn(heading, direction) +
        ' for ~' +
        meters +
        ' m' +
        (landmark ? ', past ' + landmark : '') +
        '.',
    )
    heading = direction
    i = j
  }
  const last = turn(heading, angle(end.node.xy, end.outside))
  const where = last.includes('left')
    ? 'on your left'
    : last.includes('right')
      ? 'on your right'
      : last === 'Turn around'
        ? 'behind you'
        : 'straight ahead'
  add(
    'arrive',
    end.node.floor,
    end.node.xy,
    end.outside,
    to + ' is ' + where + '.',
  )
  return steps
}

// Opposite rooms can share one hallway vertex. Anchor numbered markers on
// the room side, and consolidate repeat visits only for the same destination.
export function stopPins(
  trips: { room: string; steps: Step[] }[],
  level: number,
) {
  const pins: { p: XY; label: string; ids: number[] }[] = []
  trips.forEach(({ steps, room }, i) => {
    const end = steps.at(-1)
    if (!end || end.floor !== level) return
    const p = end.kind === 'arrive' ? doorway(end.a, end.b) : end.b
    const label = end.room ?? location(room) ?? room
    const previous = pins.find(
      (pin) => pin.label === label && pin.ids.includes(i),
    )
    if (end.kind === 'stay' && previous) {
      previous.ids.push(i + 1)
      return
    }
    const known = pins.find(
      (pin) => pin.label === label && distance(pin.p, p) < 2,
    )
    if (known) known.ids.push(i + 1)
    else pins.push({ p, label, ids: [i + 1] })
  })
  return pins
}

// Convert the incoming mathematical heading to a clockwise SVG rotation.
// In walking view the approach always runs from the bottom toward the top.
export function turnFrame(s: Step, pov: boolean) {
  const angle = pov && s.kind !== 'stay' ? s.heading - Math.PI / 2 : 0
  const dx = s.b[0] - s.a[0],
    dy = s.b[1] - s.a[1]
  const x = dx * Math.cos(angle) + dy * Math.sin(angle)
  const y = dx * Math.sin(angle) - dy * Math.cos(angle)
  // Reserve room for the approach line and arrowhead on both axes.
  const width =
    s.kind === 'walk' || s.kind === 'exit'
      ? Math.max(31, Math.abs(x) * 1.5 + 6, Math.abs(y) * 2.85 + 6)
      : 31
  const tail = s.kind === 'walk' ? (-5 * width) / 36 : 0
  const tx = tail * Math.cos(s.heading - angle),
    ty = -tail * Math.sin(s.heading - angle)
  const offset = (to: number, from: number) =>
    (Math.min(0, to, from) + Math.max(0, to, from) - to) / 2
  return {
    rotation: (angle * 180) / Math.PI,
    width,
    x,
    y,
    offsetX: offset(x, tx),
    offsetY: offset(y, ty),
  }
}
