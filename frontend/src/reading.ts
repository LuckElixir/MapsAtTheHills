import type { Step } from './routes'
import type { Stop } from './schedule'

export type ReadingTrip = Stop & {
  steps: Step[]
  from?: string
  to?: string
  note?: string
}

export function expandDistances(text: string) {
  return text.replace(
    /~(\d+) m\b/g,
    (_, n) => 'about ' + n + (n === '1' ? ' meter' : ' meters'),
  )
}

// Spell out codes so a voice won't read N08 as "no eight" or D26A as one word.
export function pronounce(text: string) {
  return expandDistances(text)
    .replace(/\b([A-Z])[- ]?(\d{1,3})([A-Z]?)\b/g, (_, wing, digits, suffix) =>
      [wing, ...digits, suffix].filter(Boolean).join(' '),
    )
    .replace(/\bGYM\s*[- ]?(\d+)/gi, 'gym section $1')
    .replace(/\bLAB ([AB])\b/g, 'Lab $1')
}

// Long utterances can be cut off by browser voices. Keep chunks short
// even when the guide includes a long, manually entered instruction.
export function speechParts(text: string) {
  const parts: string[] = []
  let remaining = pronounce(text).trim()
  while (remaining.length > 125) {
    const head = remaining.slice(0, 125)
    const sentence = head.lastIndexOf('. ') + 1
    const end =
      sentence >= 45
        ? sentence
        : head.lastIndexOf(' ') > 0
          ? head.lastIndexOf(' ')
          : 125
    parts.push(remaining.slice(0, end))
    remaining = remaining.slice(end).trimStart()
  }
  if (remaining) parts.push(remaining)
  return parts
}

export function readingPlan(
  trips: ReadingTrip[],
  day: string,
  q: number,
  skipped: number,
) {
  const media = trips.some((t) =>
    t.steps.some((s) => s.kind === 'stairs' && s.text.includes('media center')),
  )
  const preface = [
    'Day ' + day + ', quarter ' + q + '. ' + trips.length + ' stops.',
    'For planning only. No live location or obstacle detection. Verify routes and stair access with school staff.',
    'Begin at the main entrance. Face out of each classroom before following directions.',
    skipped
      ? skipped +
        ' schedule rows could not be read. Check your schedule before using this guide.'
      : '',
    media ? 'Only use the media center stairs with permission.' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const stops = trips.map((t, i) => {
    const title =
      'Stop ' +
      (i + 1) +
      '. ' +
      [
        t.time,
        t.block ? 'Block ' + t.block : t.period,
        t.course !== t.period ? t.course : '',
        t.room || 'Room unknown',
      ]
        .filter(Boolean)
        .join(', ') +
      '.'
    const custom = t.note?.trim()
    const warning = [
      !t.from && t.steps.length
        ? 'Previous room unmapped. This route restarts at the main entrance.'
        : '',
      t.to === 'Gymnasium' && /\d/.test(t.room)
        ? 'Directions lead to the main gym. Confirm your section inside.'
        : '',
      t.steps.some(
        (s) => s.kind === 'stairs' && s.text.includes('media center'),
      )
        ? 'Check permission for the media center stairs.'
        : '',
    ]
      .filter(Boolean)
      .join(' ')
    const heading = [
      title,
      warning,
      t.steps.length
        ? 'From ' + (t.from ?? 'Main entrance') + ' to ' + t.to + '.'
        : '',
    ]
      .filter(Boolean)
      .join(' ')
    const instructions = custom
      ? ['Your directions. ' + custom]
      : t.steps.length
        ? t.steps.map(
            (s, j) =>
              'Step ' +
              (j + 1) +
              ' of ' +
              t.steps.length +
              '. ' +
              (s.floor ? 'Upper floor. ' : 'Ground floor. ') +
              s.text,
          )
        : ['Room unmapped. Ask school staff for directions.']
    return { title, heading, instructions }
  })
  const lines = stops.flatMap((stop, i) =>
    stop.instructions.map((text, j) => ({
      stop: i,
      step: j,
      heading: stop.heading,
      text,
      stairs: trips[i].steps[j]?.kind === 'stairs',
    })),
  )
  const transcript = [
    preface,
    ...stops.map((s) => [s.heading, ...s.instructions].join('\n')),
  ].join('\n\n')
  return { stops, lines, preface, transcript }
}
