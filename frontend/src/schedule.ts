export type Stop = {
  block?: number
  time?: string
  period: string
  course: string
  term: string
  days: string
  room: string
}
export type Cell = { x: number; y: number; text: string }
export const terms = ['FY', 'S1', 'S2', 'Q1', 'Q2', 'Q3', 'Q4']
export function applies(stop: Stop, day: string, quarter: number) {
  return (
    (!stop.days || stop.days.includes(day)) &&
    ['FY', 'Q' + quarter, quarter <= 2 ? 'S1' : 'S2'].includes(stop.term)
  )
}

// Match the PHHS table by column headings, independent of page rotation or scale.
export function parse(cells: Cell[]) {
  const lines: Cell[][] = []
  for (const cell of cells.sort((a, b) => a.y - b.y)) {
    const last = lines.at(-1)
    if (last && Math.abs(last[0].y - cell.y) < 2) last.push(cell)
    else lines.push([cell])
  }
  let anchors: number[] = []
  const rows: Stop[] = []
  let skipped = 0
  for (const line of lines) {
    line.sort((a, b) => a.x - b.x)
    const text = line.map((c) => c.text).join(' ')
    if (/^Bus Route/i.test(text)) break
    if (/^Per(?:iod)? Course Sem(?:ester)? Days Room Teacher/i.test(text)) {
      anchors = line.map((c) => c.x)
      continue
    }
    if (
      anchors.length < 6 ||
      !/^(?:\d+|LAB\s*[A-D]?|HR|Lunch|AM|PM)\b/i.test(text)
    )
      continue
    const fields = anchors.map(() => [] as string[])
    for (const { x, text } of line) {
      const i = anchors.findIndex(
        (a, i) =>
          i > 0 && x < a - (a - anchors[i - 1]) * (i === 2 ? 0.1 : 0.35),
      )
      fields[i < 0 ? fields.length - 1 : i - 1].push(text)
    }
    const [period, course, term, days, room] = fields.map((f) =>
      f.join(' ').trim(),
    )
    if (!course || !terms.includes(term) || !/^[ABCD]+$/.test(days)) {
      skipped++
      continue
    }
    rows.push({ period, course, term, days, room })
  }
  return { rows, skipped }
}

// The two groups rotate in opposite directions. Each drops one period per day.
const order: Record<string, string> = {
  A: '123567',
  B: '234856',
  C: '341785',
  D: '412678',
}
const times = [
  '7:40 AM',
  '8:42 AM',
  '9:42 AM',
  '11:32 AM',
  '12:32 PM',
  '1:32 PM',
]
export function dayPlan(rows: Stop[], day: string, quarter: number) {
  const current = rows.filter((s) => applies(s, day, quarter))
  if (!current.length) return []
  const direct = rows.some((s) => s.block)
  const blocks = direct
    ? current.filter((s) => s.block)
    : [...order[day]].flatMap((period, i) =>
        current
          .filter((s) => s.period === period)
          .map((s) => ({ ...s, block: i + 1, time: times[i] })),
      )
  const labs = current.filter((s) => /^LAB/i.test(s.period))
  const extras = direct
    ? []
    : current.filter((s) => !/^([1-8]|LAB.*)$/i.test(s.period))
  const lunch = (period: string, time: string): Stop => ({
    period,
    time,
    course: 'Lunch',
    room: 'Cafeteria',
    days: day,
    term: 'Q' + quarter,
  })
  const mid = labs.length
    ? ['A', 'B'].flatMap((letter, i) => {
        const time = i ? '11:05 AM' : '10:40 AM'
        const matches = labs.filter((s) => s.period.endsWith(letter))
        return matches.length
          ? matches.map((s) => ({ ...s, time }))
          : [lunch('Lunch ' + letter, time)]
      })
    : [lunch('Lunch', '10:40 AM')]
  return [
    ...blocks.filter((s) => s.block! <= 3),
    ...mid,
    ...blocks.filter((s) => s.block! > 3),
    ...extras,
  ]
}

// The rotation export has one page per quarter. Its block labels mark row
// boundaries and the four A–D column headers are centered above the cells.
export function parseRotation(cells: Cell[]) {
  const term = cells
    .find((c) => /High School.*Q[1-4]$/i.test(c.text))
    ?.text.slice(-2)
  const a = cells.find((c) => c.text === 'A')
  if (!term || !a) return
  const headers = [...'ABCD'].map((d) =>
    cells.find((c) => c.text === d && Math.abs(c.y - a.y) < 2),
  )
  if (headers.some((c) => !c)) return
  const width = headers[1]!.x - a.x
  const bands = cells
    .filter(
      (c) =>
        c.x < a.x - width / 2 &&
        /^(Block [1-6]|Lunch( [AB] \/ Lab [AB])?)$/.test(c.text),
    )
    .sort((a, b) => a.y - b.y)
  const rows: Stop[] = []
  let skipped = 0
  bands.forEach(({ text, y }, i) => {
    if (text === 'Lunch') return
    const block = text.startsWith('Block') ? Number(text.slice(-1)) : undefined
    const period = block ? String(block) : 'LAB ' + text.slice(-1)
    const band = cells.filter(
      (c) => c.y >= y - 2 && c.y < (bands[i + 1]?.y ?? Infinity) - 2,
    )
    const time = band
      .find((c) => c.x < a.x - width / 2 && /^\d+:\d\d[AP]M$/.test(c.text))
      ?.text.replace(/([AP]M)$/, ' $1')
    headers.forEach((header) => {
      const column = band
        .filter((c) => Math.abs(c.x - header!.x) < width / 2)
        .sort((a, b) => a.y - b.y)
      if (!column.length) return
      const idx = column.findIndex((c) => /^Room:/i.test(c.text))
      const room = column[idx]?.text.match(/^Room:\s*(\S+)/i)?.[1]
      if (!room || idx < 1) {
        skipped++
        return
      }
      // The line immediately before the room contains the teacher.
      const course = column
        .slice(0, Math.max(1, idx - 1))
        .map((c) => c.text)
        .join(' ')
      rows.push({ period, block, course, room, term, days: header!.text, time })
    })
  })
  return { rows, skipped }
}
