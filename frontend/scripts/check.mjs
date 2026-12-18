import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, applies, dayPlan, parseRotation } from '../src/schedule.ts'
import { directions, rooms, resolve, doorway, location } from '../src/routes.ts'

test('PHHS table parsing stops before the bus section and excludes teacher fields', () => {
  const rows = [
    ['Per', 'Course', 'Sem', 'Days', 'Room', 'Teacher'],
    ['4', 'Art', 'Q1', 'ABCD', 'E04', 'Example'],
    ['4', 'Health', 'S2', 'ABCD', 'D26A', 'Example'],
    ['LAB A', 'Science', 'FY', 'C', 'B12', 'Example'],
    ['Bus Route', 'Time', 'Days', 'Bus Stop'],
    ['1', 'Example', 'FY', 'A', 'D04', 'Example'],
  ]
  const cells = rows.flatMap((row, i) =>
    row.map((text, j) => ({
      x: [20, 60, 290, 340, 390, 450][j],
      y: 100 + i * 14,
      text,
    })),
  )
  const parsed = parse(cells.reverse())
  assert.equal(parsed.rows.length, 3)
  assert.deepEqual(parsed.rows[0], {
    period: '4',
    course: 'Art',
    room: 'E04',
    days: 'ABCD',
    term: 'Q1',
  })
  assert.deepEqual(
    parsed.rows.filter((r) => applies(r, 'C', 3)).map((r) => r.room),
    ['D26A', 'B12'],
  )
  assert.deepEqual(
    parsed.rows.filter((r) => applies(r, 'A', 1)).map((r) => r.room),
    ['E04'],
  )
})

test('unknown rooms, numbered doors, repeated classes and floor changes', () => {
  assert.equal(resolve('n8'), 'N08')
  assert.equal(resolve('D35'), 'D35')
  assert.equal(resolve('D-26A'), 'D26A')
  assert.deepEqual(directions('missing', 'D04'), [])
  assert.deepEqual(directions('D67', 'D67'), ['Stay in D67.'])
  assert.match(directions('D11', 'D67').join(' '), /stairs up/)
  assert.match(directions('D67', 'D11').join(' '), /stairs down/)
  assert.deepEqual(directions('D39', 'D41'), [
    'Turn left for ~5 m.',
    'D41 is on your left.',
  ])
})

test('every mapped door has a route from the entrance', () => {
  for (const room of rooms) {
    const steps = directions('Main entrance', room)
    assert.ok(steps.length, room)
    assert.ok(steps.at(-1).includes(room))
    assert.doesNotMatch(steps.join(' '), /undefined|NaN/)
  }
})

test('PHHS rotation drops the correct periods and includes only applicable labs', () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({
    period: String(i + 1),
    term: 'FY',
    days: 'ABCD',
  }))
  rows.push({ period: 'LAB A', term: 'FY', days: 'C' })
  const plans = [...'ABCD'].map((day) => dayPlan(rows, day, 1))
  assert.deepEqual(
    plans.map((stops) =>
      stops
        .filter((s) => s.block)
        .map((s) => s.period)
        .join(''),
    ),
    ['123567', '234856', '341785', '412678'],
  )
  assert.deepEqual(
    plans[2].slice(3, 5).map((s) => s.period),
    ['LAB A', 'Lunch B'],
  )
})

test('rotation table keeps wrapped courses and separates day columns', () => {
  const cells = [
    [250, 50, 'High School - Q2'],
    ...[...'ABCD'].map((d, i) => [250 + 144 * i, 114, d]),
    [39, 130, 'Block 1'],
    [39, 140, '7:40AM'],
    [186, 131, 'Art'],
    [186, 140, 'Teacher'],
    [186, 148, 'Room: D41 FY'],
    [330, 131, 'World'],
    [330, 140, 'History'],
    [330, 148, 'Teacher'],
    [330, 156, 'Room: D67 FY'],
  ]
  const { rows } = parseRotation(cells.map(([x, y, text]) => ({ x, y, text })))
  assert.deepEqual(
    rows.map((r) => [r.course, r.room, r.days, r.term, r.time]),
    [
      ['Art', 'D41', 'A', 'Q2', '7:40 AM'],
      ['World History', 'D67', 'B', 'Q2', '7:40 AM'],
    ],
  )
})

test('visual directions follow the route and change levels only at stairs', async () => {
  const { trace } = await import('../src/routes.ts')
  for (const room of rooms) {
    for (const [a, b] of [
      ['Main entrance', room],
      [room, 'D39'],
    ]) {
      const steps = trace(a, b)
      assert.ok(steps.length)
      for (const [i, step] of steps.entries()) {
        assert.ok([...step.a, ...step.b, step.heading].every(Number.isFinite))
        if (!i) continue
        assert.deepEqual(steps[i - 1].b, step.a)
        assert.equal(
          step.floor !== steps[i - 1].floor,
          steps[i - 1].kind === 'stairs',
        )
      }
    }
  }
})

test('labels are inside rooms on the correct side of their hall', async () => {
  const { default: campus } = await import('../src/campus.json', {
    with: { type: 'json' },
  })
  const { default: floors } = await import('../src/floors.json', {
    with: { type: 'json' },
  })
  campus.forEach(({ doors, centers, roomIndices }, level) => {
    const rings = floors[level].rooms
      .split('Z')
      .filter(Boolean)
      .map((path) =>
        path
          .slice(1)
          .split(' ')
          .map((pair) => pair.split(',').map(Number)),
      )
    function contains([x, y], ring) {
      return (
        ring.filter(([a, b], i) => {
          const [c, d] = ring[(i + 1) % ring.length]
          return b > -y !== d > -y && x < ((c - a) * (-y - b)) / (d - b) + a
        }).length %
          2 ===
        1
      )
    }
    for (const [room, entries] of Object.entries(doors)) {
      if (!/^[A-Z]\d/.test(room)) continue
      const pos = centers[room]
      const footprint = rings[roomIndices[room]]
      assert.ok(pos && footprint && contains(pos, footprint), room)
      for (const [, hall, outside] of entries) {
        assert.ok(
          contains(doorway(hall, outside), footprint),
          room + ' pin crosses a wall',
        )
      }
      const [, [x, y], [u, v]] = entries[0]
      assert.ok((pos[0] - x) * (u - x) + (pos[1] - y) * (v - y) > 0, room)
    }
  })
  assert.ok(campus[0].centers.D24[0] < campus[0].centers.D25[0])
  assert.equal(campus[0].doors.D26A[0][0], 5)
  assert.ok(campus[1].centers.D68[1] < campus[1].centers.D66[1])
})
test('opposite doors get distinct pins, repeated classes share a pin', async () => {
  const { trace, stopPins } = await import('../src/routes.ts')
  const trips = ['N01', 'N08', 'N08'].map((room, i, rooms) => ({
    room,
    steps: trace(rooms[i - 1] ?? 'Main entrance', room),
  }))
  const pins = stopPins(trips, 0)
  assert.deepEqual(
    pins.map((p) => p.ids),
    [[1], [2, 3]],
  )
  assert.ok(pins[0].p[0] < 0 && pins[1].p[0] > 0)
  assert.deepEqual(stopPins(trips, 1), [])
})

test('N-wing staircase works both ways with either media setting', async () => {
  const { trace } = await import('../src/routes.ts')
  for (const allow of [false, true]) {
    for (const [from, to, dir] of [
      ['N03', 'N11', 'up'],
      ['N11', 'N03', 'down'],
    ]) {
      const steps = trace(from, to, allow)
      const transfers = steps.filter((s) => s.kind === 'stairs')
      assert.equal(transfers.length, 1)
      assert.ok(transfers[0].text.includes('N-wing stairs ' + dir))
      assert.ok(transfers[0].a[1] > 105)
      assert.ok(steps.every((s) => s.a[1] > 98))
    }
  }
})
test('media access is opt-in, reversible and isolated between calls', async () => {
  const { trace } = await import('../src/routes.ts')
  for (const [from, to] of [
    ['Media center', 'Mezzanine'],
    ['Mezzanine', 'Media center'],
  ]) {
    const before = trace(from, to)
    assert.ok(before.some((s) => s.text.includes('main stairs')))
    assert.deepEqual(trace(from, to, false), before)
    const enabled = trace(from, to, true)
    assert.ok(
      enabled.some(
        (s) => s.kind === 'stairs' && s.text.includes('media center stairs'),
      ),
    )
    for (let i = 1; i < enabled.length; i++)
      assert.deepEqual(enabled[i].a, enabled[i - 1].b)
    assert.deepEqual(trace(from, to), before)
  }
})

test('walking view keeps straight ahead up and turns on the correct side', async () => {
  const { turnFrame } = await import('../src/routes.ts')
  for (const heading of [0, Math.PI / 6, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (const turn of [0, Math.PI / 2, -Math.PI / 2]) {
      const s = {
        kind: 'walk',
        heading,
        a: [0, 0],
        b: [10 * Math.cos(heading + turn), 10 * Math.sin(heading + turn)],
      }
      const { x, y } = turnFrame(s, true)
      assert.ok(Math.abs(x + 10 * Math.sin(turn)) < 1e-6)
      assert.ok(Math.abs(y + 10 * Math.cos(turn)) < 1e-6)
      assert.equal(turnFrame(s, false).rotation, 0)
    }
  }
})
test('turn images frame both the approach and the destination in either mode', async () => {
  const { turnFrame, trace } = await import('../src/routes.ts')
  for (const room of rooms)
    for (const s of trace('Main entrance', room))
      for (const pov of [true, false]) {
        const { rotation, width, x, y, offsetX, offsetY } = turnFrame(s, pov)
        assert.ok(
          [rotation, width, x, y, offsetX, offsetY].every(Number.isFinite),
        )
        if (s.kind !== 'walk') continue
        const scale = width / 36,
          angle = s.heading - (rotation * Math.PI) / 180
        for (const [px, py] of [
          [0, 0],
          [x, y],
          [-5 * scale * Math.cos(angle), 5 * scale * Math.sin(angle)],
        ]) {
          assert.ok(Math.abs(px - x / 2 - offsetX) + 2 * scale < width / 2)
          assert.ok(Math.abs(py - y / 2 - offsetY) + 2 * scale < width / 3.28)
        }
      }
})

test('kit IDs never appear as rooms or waypoints around the gym and cafeteria', () => {
  for (const code of ['G01', 'G-04', 'C10', 'C14', 'G16', 'A07']) {
    assert.equal(location(code), undefined)
  }
  for (const code of ['GYM4', 'Gym 4', 'GYM-4', 'gym'])
    assert.equal(location(code), 'Gymnasium')
  assert.equal(location('A01'), 'A01')
  assert.doesNotMatch(rooms.join(' '), /\b[GC]\d/)
  for (const venue of ['Gymnasium', 'Cafeteria', 'Auditorium']) {
    assert.ok(rooms.includes(venue))
    for (const room of rooms) {
      for (const [a, b] of [
        [venue, room],
        [room, venue],
      ]) {
        const route = directions(a, b)
        assert.ok(route.length)
        assert.doesNotMatch(route.join(' '), /\b[GC]\d/)
      }
    }
  }
  assert.match(directions('Gymnasium', 'D48')[0], /cafeteria/)
  assert.match(directions('Cafeteria', 'D48')[0], /D-wing/)
  assert.match(directions('Cafeteria', 'Auditorium')[0], /auditorium/)
})
test('repeated gym sections keep the pin at the shared entrance', async () => {
  const { trace, stopPins } = await import('../src/routes.ts')
  const trips = ['GYM4', 'GYM4'].map((room, i) => ({
    room,
    steps: trace(i ? 'Gymnasium' : 'Main entrance', location(room)),
  }))
  const pins = stopPins(trips, 0)
  assert.equal(pins.length, 1)
  assert.equal(pins[0].label, 'Gymnasium')
  assert.deepEqual(pins[0].ids, [1, 2])
})

test('a listed lunch replaces the default, and a dropped period alone does not create a trip', () => {
  const item = {
    period: '1',
    course: 'Music',
    days: 'ABCD',
    term: 'FY',
    room: 'D39',
  }
  const lunch = { ...item, period: 'Lunch', course: 'Lunch', room: 'Cafeteria' }
  const schedule = [item, { ...item, period: '5' }, lunch]
  assert.deepEqual(
    dayPlan(schedule, 'A', 1).map((s) => s.room),
    ['D39', 'Cafeteria', 'D39'],
  )
  assert.deepEqual(dayPlan([item], 'B', 1), [])
  const half = { ...item, period: 'LAB A', room: 'D67' }
  assert.deepEqual(
    dayPlan([...schedule, half], 'A', 1).map((s) => s.room),
    ['D39', 'D67', 'Cafeteria', 'D39'],
  )
  assert.equal(dayPlan([{ ...item, period: 'LAB' }], 'A', 1)[0].room, 'D39')
})

test('rotation export accepts a separate room value and space before AM', () => {
  const cells = [
    [50, 20, 'Sample High School Q2'],
    ...[...'ABCD'].map((d, i) => [135 + 120 * i, 50, d]),
    [30, 80, 'Block 1'],
    [30, 92, '7:40 AM'],
    [135, 80, 'Art'],
    [135, 92, 'Example'],
    [135, 104, 'Room:'],
    [177, 104, 'D52 FY'],
    [255, 80, 'Music'],
    [255, 92, 'Example'],
    [255, 104, 'Room:'],
  ]
  const result = parseRotation(cells.map(([x, y, text]) => ({ x, y, text })))
  assert.equal(result.skipped, 1)
  assert.deepEqual(
    result.rows.map(({ room, time, days }) => [room, time, days]),
    [['D52', '7:40 AM', 'A']],
  )
})

test('nonconsecutive returns to a room keep the exact stop numbers', async () => {
  const { trace, stopPins } = await import('../src/routes.ts')
  const trips = ['D52', 'D53', 'D52', 'Cafeteria', 'D52', 'D51', 'D52'].map(
    (room, i, all) => ({
      room,
      steps: trace(all[i - 1] ?? 'Main entrance', room),
    }),
  )
  assert.deepEqual(
    stopPins(trips, 1).find((pin) => pin.label === 'D52').ids,
    [1, 3, 5, 7],
  )
})

test('on-device speech spells room codes and keeps long notes intact', async () => {
  const { pronounce, speechParts } = await import('../src/reading.ts')
  assert.equal(
    pronounce('N08 to D26A, ~12 m. GYM4.'),
    'N 0 8 to D 2 6 A, about 12 meters. gym section 4.',
  )
  const note = 'Take the second door on the right. '.repeat(22).trim()
  const parts = speechParts(note)
  assert.ok(parts.every((p) => p.length <= 125))
  assert.equal(parts.join(' '), note)
})
test('the spoken and text guides include floors, warnings, overrides and repeated stops', async () => {
  const { readingPlan } = await import('../src/reading.ts')
  const { trace } = await import('../src/routes.ts')
  const trip = (from, to) => ({
    from,
    to,
    room: to,
    steps: trace(from ?? 'Main entrance', to),
    period: '1',
    course: 'Test',
  })
  const trips = [
    trip('Main entrance', 'D48'),
    trip('D48', 'D48'),
    trip('D48', 'unknown'),
    trip(undefined, 'N01'),
    { ...trip('N01', 'N02'), note: 'Use the marked door.', steps: [] },
  ]
  const { lines, transcript } = readingPlan(trips, 'B', 2, 1)
  assert.match(transcript, /Day B, quarter 2/)
  assert.match(transcript, /could not be read/)
  assert.match(transcript, /Upper floor. Stay in D48/)
  assert.match(transcript, /Room unmapped/)
  assert.match(transcript, /restarts at the main entrance/)
  assert.match(transcript, /Use the marked door/)
  assert.ok(lines.some((l) => l.stairs))
  assert.ok(lines.every((l) => transcript.includes(l.text)))
})
