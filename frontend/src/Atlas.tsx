import { useRef, useState } from 'react'
import {
  MapPinned,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { turnFrame, stopPins, doorway, type Step } from './routes'
import floors from './floors.json'
import stairData from './stairs.json'
import campus from './campus.json'
import './atlas.css'
import { pronounce, expandDistances } from './reading'

type XY = number[]
const blue = '#1259e7',
  mint = '#007956',
  purple = '#7443bf'
const name = (floor: number) => (floor ? 'Upper floor' : 'Ground floor')
const point = (p: XY) => p[0] + ',' + -p[1]
const at = (p: XY) => 'translate(' + point(p) + ')'
const advance = (p: XY, angle: number, len: number) => [
  p[0] + Math.cos(angle) * len,
  p[1] + Math.sin(angle) * len,
]
const heading = (a: XY, b: XY) => Math.atan2(b[1] - a[1], b[0] - a[0])
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
const colors: Record<string, string> = {
  'Media center': '#b7e7e7',
  Mezzanine: '#b7e7e7',
  Auditorium: '#dcd5f8',
  Cafeteria: '#ffe3a9',
  Gymnasium: '#beebd8',
}
const landmarks: [string, number, XY][] = [
  ['Gymnasium', 0, [-56.5, 93]],
  ['Cafeteria', 0, [-56, 46]],
  ['Auditorium', 0, [-98, 38]],
  ['Media center', 0, [0, 46]],
  ['Mezzanine', 1, [0, 46]],
]
const stairPoints = stairData.flatMap((s) => [s.landing, s.center])
// Labels use the room interiors, independent of hallway width or door angle.
const labels = campus.map((f) =>
  Object.entries(f.centers).map(([code, pos]) => ({ code, pos })),
)

const outlines = campus.map((f, level) => {
  const paths = floors[level].rooms.split('Z')
  return new Map(
    Object.entries(f.roomIndices).map(([room, index]) => [
      room,
      paths[index] + 'Z',
    ]),
  )
})

// The mesh paths are in Blender metres with SVG's vertical axis reversed.
function Base({
  level,
  rotation = 0,
  detail = false,
  focus,
  pins = [],
  visible,
}: {
  level: number
  rotation?: number
  detail?: boolean
  focus?: string
  pins?: { label: string }[]
  visible?: (p: XY, halfWidth: number) => boolean
}) {
  const f = floors[level]
  const highlight =
    focus &&
    (outlines[level].get(focus) ??
      Object.entries(f).find(([k]) => k === focus)?.[1])
  return (
    <g strokeLinejoin="round">
      <path d={f.base} fill="#a3b7cc" transform="translate(-.44 1.35)" />
      <path
        d={f.base}
        fill="white"
        stroke="#8ea8c1"
        strokeWidth=".38"
        transform="translate(-.44 -.48)"
      />
      <path
        d={f.rooms}
        fill="#dbe6f1"
        fillRule="evenodd"
        stroke="#9db3cb"
        strokeWidth=".32"
      />
      {Object.entries(f).map(
        ([k, d]) =>
          colors[k] && (
            <path
              key={k}
              d={d}
              fill={colors[k]}
              fillRule="evenodd"
              stroke="#90a7bc"
              strokeWidth=".32"
            />
          ),
      )}
      {highlight && (
        <path
          d={highlight}
          fill="#9bf1ca"
          stroke={mint}
          fillRule="evenodd"
          strokeWidth=".38"
        />
      )}
      {stairData.map(({ name, center, heading }) => (
        <g
          className={name === 'media center' ? 'mediaStair' : undefined}
          key={name}
          transform={at(center) + ' rotate(' + -heading + ')'}
        >
          <rect
            x="-3.5"
            y="-2"
            width="7"
            height="4"
            rx=".35"
            fill="#ede6ff"
            stroke="#8564be"
            strokeWidth=".26"
          />
          {[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((x) => (
            <path
              key={x}
              d={'M' + x + ' -1.88v3.76'}
              stroke="#896ac4"
              strokeWidth=".28"
            />
          ))}
        </g>
      ))}
      <g
        textAnchor="middle"
        dominantBaseline="central"
        fill="#38516b"
        fontWeight="700"
      >
        {landmarks.map(
          ([label, l, p]) =>
            l === level &&
            (!visible || visible(p, label.length * 0.65)) &&
            !pins.some((pin) => pin.label === label) && (
              <text
                key={label}
                transform={at(p) + ` rotate(${-rotation})`}
                fontSize={detail ? 2 : 2.65}
              >
                {label}
              </text>
            ),
        )}
        {labels[level].map(
          ({ code, pos }) =>
            (!visible || visible(pos, code.length * 0.54)) &&
            !pins.some((pin) => pin.label === code) && (
              <text
                key={code}
                fill={focus === code ? '#003f2b' : undefined}
                fontWeight={focus === code ? 900 : undefined}
                transform={at(pos) + ` rotate(${-rotation})`}
                fontSize={detail ? 1.48 : 1.56}
              >
                {code}
              </text>
            ),
        )}
      </g>
    </g>
  )
}
function Stair({
  p,
  size = 1,
  rotation = 0,
}: {
  p: XY
  size?: number
  rotation?: number
}) {
  return (
    <g transform={at(p) + ` rotate(${-rotation})` + ' scale(' + size + ')'}>
      <rect
        x="-3"
        y="-3"
        width="6"
        height="6"
        rx="1.4"
        stroke="white"
        strokeWidth=".55"
        fill={purple}
      />
      <path
        d="M-2 1.6h1.2V.4H.4V-.8h1.2V-2"
        stroke="white"
        strokeWidth=".7"
        fill="none"
      />
    </g>
  )
}
function Line({
  step,
  width = 2.2,
  arrows,
}: {
  step: Step
  width?: number
  arrows: boolean
}) {
  const { a, b } = step
  const len = dist(a, b)
  if (!len) return null
  return (
    <g transform={at(a) + ' rotate(' + (-heading(a, b) * 180) / Math.PI + ')'}>
      <path
        d={'M0 0 H' + len}
        stroke={blue}
        strokeWidth={width}
        strokeLinecap="round"
      />
      {arrows &&
        Array.from({ length: Math.floor(len / (width * 3.6)) }, (_, i) => (
          <path
            key={i}
            d="M-.19 -.29L.13 0L-.19 .29"
            transform={
              'translate(' +
              (len * (i + 0.5)) / Math.floor(len / (width * 3.6)) +
              ' 0) scale(' +
              width +
              ')'
            }
            fill="none"
            stroke="white"
            strokeWidth=".16"
          />
        ))}
    </g>
  )
}

type Trip = { steps: Step[]; room: string }
function Overview({
  level,
  trips,
  selected,
}: {
  level: number
  trips: Trip[]
  selected: number
}) {
  const xl = level ? -50 : -129,
    xr = level ? 50 : 90
  const steps = trips
    .flatMap((t, i) => (selected < 0 || selected === i ? t.steps : []))
    .filter((s) => s.floor === level)
  const pins = stopPins(trips, level).filter(
    (pin) =>
      selected < 0 ||
      pin.ids.includes(selected + 1) ||
      (selected > 0 && pin.ids.includes(selected)),
  )
  const occupied: XY[] = []
  const start = trips[selected]?.steps[0]
  const track = steps
    .filter((s) => s.kind === 'walk' || s.kind === 'exit')
    .map((s) => 'M' + point(s.a) + 'L' + point(s.b))
    .join(' ')
  return (
    <svg
      role="img"
      aria-label={name(level) + ' route'}
      viewBox={level ? '-50 -120 100 130' : '-129 -131 219 144'}
      className="plan"
    >
      <Base
        level={level}
        pins={pins}
        focus={trips[selected]?.steps.at(-1)?.room}
      />
      {steps.map(({ a, b }, i) => (
        <line
          key={i}
          x1={a[0]}
          y1={-a[1]}
          x2={b[0]}
          y2={-b[1]}
          stroke="white"
          strokeWidth="3.3"
          strokeLinecap="round"
        />
      ))}
      {steps.map((s, i) => (
        <Line key={i} step={s} arrows={selected >= 0} />
      ))}
      {selected >= 0 && track && (
        <path
          className="movingRoute"
          d={track}
          fill="none"
          stroke="#fff"
          strokeWidth=".52"
          strokeDasharray="1 5"
        />
      )}
      {stairData.map(
        ({ landing, center, name }) =>
          steps.some(
            (s) =>
              (['stairs', 'orient'].includes(s.kind) ||
                (s.kind === 'walk' && name === 'media center')) &&
              dist(s.a, landing) < 0.1,
          ) && (
            <g key={name}>
              <path
                d={'M' + point(landing) + 'L' + point(center)}
                stroke={purple}
                strokeWidth="1.7"
              />
              <Stair p={center} size={0.82} />
            </g>
          ),
      )}
      {start?.floor === level && (
        <circle
          transform={at(start.a)}
          fill={mint}
          r="2.4"
          stroke="white"
          strokeWidth=".7"
        />
      )}
      {!level && (
        <g fill={mint}>
          <circle cx="0" cy="-1.54" r="2.25" stroke="white" strokeWidth=".75" />
          <text x="0" y="6" textAnchor="middle" fontSize="3.8" fontWeight="800">
            Entrance
          </text>
        </g>
      )}
      {pins.map(({ p, ids, label }) => {
        const text = ids.join('·') + '  ' + label
        const w = Math.min(xr - xl - 2, text.length * 2.05 + 4)
        const choices = [...Array(6)].flatMap((_, i) =>
          (p[1] > 70 ? [1, -1] : [-1, 1]).flatMap((sign) =>
            [0, -10, 10].map((dx) => [
              Math.min(xr - w / 2, Math.max(xl + w / 2, p[0] + dx)),
              p[1] + sign * (9 + i * 8),
            ]),
          ),
        )
        const roomCenter = labels[level].find((l) => l.code === label)?.pos
        if (roomCenter)
          choices.sort((a, b) => dist(a, roomCenter) - dist(b, roomCenter))
        const pos =
          choices.find(
            (c) =>
              c[1] > -4 &&
              c[1] < (level ? 115 : 126) &&
              ![...occupied].some(
                (o) =>
                  Math.abs(c[0] - o[0]) < (o[2] + w) / 2 + 1 &&
                  Math.abs(c[1] - o[1]) < 9,
              ) &&
              ![...pins.map((pin) => pin.p), ...stairPoints].some(
                (o) =>
                  Math.abs(c[0] - o[0]) < w / 2 + 2 &&
                  Math.abs(c[1] - o[1]) < 6,
              ),
          ) ?? choices[0]
        occupied.push([...pos, w])
        const color =
          selected < 0
            ? '#102b50'
            : ids.includes(selected + 1)
              ? blue
              : ids.includes(selected)
                ? mint
                : '#64798e'
        return (
          <g key={label + point(p)}>
            <path
              d={'M' + point(p) + 'L' + point(pos)}
              stroke={color}
              strokeWidth=".7"
            />
            <circle
              transform={at(p)}
              r="2"
              fill={color}
              stroke="white"
              strokeWidth=".75"
            />
            <g transform={at(pos)}>
              <rect
                x={-w / 2}
                y="-4"
                width={w}
                height="8"
                rx="2.5"
                fill={color}
                stroke="white"
                strokeWidth=".42"
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={Math.min(3.5, (w - 3) / (text.length * 0.58))}
                fontWeight="800"
                fill="white"
              >
                {text}
              </text>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

export function Atlas({ trips }: { trips: Trip[] }) {
  const [selected, set] = useState(-1)
  const dialog = useRef<HTMLDialogElement>(null)
  const [large, expand] = useState(0)
  const [zoom, resize] = useState(1)
  if (!trips.some((t) => t.steps.length)) return null
  const controls = (
    <div className="tripButtons">
      <button aria-pressed={selected === -1} onClick={() => set(-1)}>
        Whole day
      </button>
      {trips.map(({ room, steps }, i) => (
        <button
          key={i}
          disabled={!steps.length}
          aria-pressed={selected === i}
          onClick={() => set(i === selected ? -1 : i)}
        >
          {i + 1} · {room}
        </button>
      ))}
    </div>
  )
  return (
    <div className="atlas">
      <div className="mapHeading">
        <MapPinned size={22} /> Daily route{' '}
        <span>Numbers follow your schedule</span>
      </div>
      {controls}
      <div className="levels">
        {[0, 1].map((level) => (
          <div key={level} className="level">
            <div className="floorTitle">
              {name(level)}
              <button
                aria-label={'Enlarge ' + name(level)}
                onClick={() => {
                  resize(1)
                  expand(level)
                  dialog.current?.showModal()
                }}
              >
                <Maximize2 />
              </button>
            </div>
            <Overview trips={trips} level={level} selected={selected} />
            {selected >= 0 && (
              <div className="printOverview">
                <Overview trips={trips} level={level} selected={-1} />
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="legend">
        <span>Walking route</span>
        <span>Stairs</span>
        <span>Stop</span>
        {trips.some((t) => !t.steps.length) && (
          <b>Custom or unmapped trips omitted</b>
        )}
      </div>
      <dialog
        aria-label="Enlarged school map"
        ref={dialog}
        className="largeMap"
      >
        <div className="dialogBar">
          <strong role="status">
            {name(large)} · {zoom * 100}%
          </strong>
          <button
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => resize(zoom - 0.5)}
          >
            <ZoomOut />
          </button>
          <button
            aria-label="Zoom in"
            disabled={zoom >= 3}
            onClick={() => resize(zoom + 0.5)}
          >
            <ZoomIn />
          </button>
          <button onClick={() => expand(1 - large)}>
            Show {name(1 - large).toLowerCase()}
          </button>
          <button
            aria-label="Close map"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {controls}
        <div
          tabIndex={0}
          role="region"
          aria-label="Scrollable floor plan"
          className="mapWindow"
        >
          <div style={{ width: zoom * 100 + '%', height: zoom * 65 + 'dvh' }}>
            <Overview trips={trips} level={large} selected={selected} />
          </div>
        </div>
      </dialog>
    </div>
  )
}

function Turn({ s, pov }: { s: Step; pov: boolean }) {
  const { kind, a, b, floor, heading: h } = s
  const walking = kind === 'walk',
    arrived = kind === 'arrive',
    stairs = kind === 'stairs',
    orient = kind === 'orient'
  const dir = walking ? heading(a, b) : h
  const origin = kind === 'exit' ? b : a
  const end = walking
    ? b
    : kind === 'exit'
      ? a
      : advance(origin, dir, orient ? 6 : 0)
  const bay =
    (stairs || orient) &&
    stairData.find((st) => dist(st.landing, origin) < 0.1)?.center
  const center = bay
    ? origin
    : [(origin[0] + end[0]) / 2, (origin[1] + end[1]) / 2]
  const { rotation, width, offsetX, offsetY } = turnFrame(s, pov)
  const scale = width / 36
  const tail = advance(origin, h, -5 * scale)
  const tip = walking ? b : orient ? end : kind === 'exit' ? a : origin
  const target = arrived ? doorway(a, b) : tip
  const pts =
    kind === 'exit'
      ? [doorway(b, a), b]
      : kind === 'stay'
        ? [a]
        : orient
          ? [a, end]
          : [tail, origin, target]
  if (bay) {
    if (stairs) pts.push(bay)
    else pts.unshift(bay)
  }
  const path = 'M' + pts.map(point).join('L')
  // On very short walks a full arrowhead can cover the bend.
  const arrowSize = walking
    ? Math.min(scale, Math.max(0.32, dist(a, b) / 2.4))
    : scale
  // Cropped digits can make a neighboring room appear to have another ID.
  // Check the upright label bounds in the rotated camera frame.
  const rad = (rotation * Math.PI) / 180
  const cos = Math.cos(rad),
    sin = Math.sin(rad)
  function visible(p: XY, halfWidth: number) {
    const dx = p[0] - center[0],
      dy = p[1] - center[1]
    return (
      Math.abs(dx * cos + dy * sin - offsetX) + halfWidth < width / 2 &&
      Math.abs(dx * sin - dy * cos - offsetY) + 1.1 < width / 3.28
    )
  }
  const angle = dir
  return (
    <svg
      viewBox={[
        center[0] + offsetX - width / 2,
        -center[1] + offsetY - width / 3.28,
        width,
        width / 1.64,
      ].join(' ')}
      aria-hidden="true"
    >
      <g transform={`rotate(${rotation} ${center[0]} ${-center[1]})`}>
        <Base
          level={floor}
          detail
          rotation={rotation}
          focus={s.room}
          visible={visible}
        />
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={path} stroke="white" strokeWidth={scale * 2.4} />
          <path d={path} stroke={blue} strokeWidth={scale * 1.45} />
        </g>
        {stairs || orient ? (
          <Stair rotation={rotation} p={bay || origin} size={scale * 0.84} />
        ) : (
          <circle
            transform={at(pts[0])}
            r={scale * 1.2}
            stroke="white"
            strokeWidth={scale * 0.5}
            fill={blue}
          />
        )}
        {arrived || kind === 'stay' ? (
          <circle
            transform={at(target)}
            r={1.1 * scale}
            fill={mint}
            stroke="white"
            strokeWidth={0.46 * scale}
          />
        ) : (
          !stairs && (
            <path
              d="M1.5 0L-2.1-1.9L-1.5 0L-2.1 1.9Z"
              transform={
                at(kind === 'exit' ? b : tip) +
                ' rotate(' +
                (-angle * 180) / Math.PI +
                ') scale(' +
                arrowSize +
                ')'
              }
              fill={blue}
              stroke="white"
              strokeWidth=".25"
            />
          )
        )}
      </g>
    </svg>
  )
}
export function Turns({ steps, pov }: { steps: Step[]; pov: boolean }) {
  const [current, set] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)
  const s = steps[current] ?? steps[0]
  return (
    <>
      <ol className="textDirections">
        {steps.map((step, i) => (
          <li key={i}>
            <span className="floorTag">{name(step.floor)}. </span>
            {expandDistances(step.text)}{' '}
          </li>
        ))}
      </ol>
      <ol className="turns">
        {steps.map((s, i) => (
          <li key={i}>
            <button
              aria-label={pronounce(
                'Step ' +
                  (i + 1) +
                  ' of ' +
                  steps.length +
                  '. ' +
                  name(s.floor) +
                  '. ' +
                  s.text +
                  ' Open details.',
              )}
              aria-haspopup="dialog"
              onClick={() => {
                set(i)
                modal.current?.showModal()
              }}
            >
              <span className="picture">
                <Turn s={s} pov={pov} />
                <span>
                  {name(s.floor)}
                  {s.room && ' · ' + s.room}
                </span>
              </span>
              <span className="instruction">
                <strong>{i + 1}</strong>
                {s.text}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <dialog
        className="turnDialog"
        aria-label="Turn details"
        ref={modal}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' && current) set(current - 1)
          if (e.key === 'ArrowRight' && current < steps.length - 1)
            set(current + 1)
        }}
      >
        <div className="dialogBar">
          <button
            disabled={!current}
            aria-label="Previous turn"
            onClick={() => set(current - 1)}
          >
            <ChevronLeft />
          </button>
          <strong>
            {name(s.floor)} · {current + 1} / {steps.length}
          </strong>
          <button
            disabled={current >= steps.length - 1}
            aria-label="Next turn"
            onClick={() => set(current + 1)}
          >
            <ChevronRight />
          </button>
          <button
            aria-label="Close directions"
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <Turn key={current} s={s} pov={pov} />
        <div role="status" aria-atomic="true">
          <h2>
            <span className="srOnly">
              {name(s.floor)}. Step {current + 1} of {steps.length}.{' '}
            </span>
            {s.text}
          </h2>
        </div>
      </dialog>
    </>
  )
}
