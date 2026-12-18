import { useRef, useState } from 'react'
import {
  ArrowRight,
  FileText,
  LockKeyhole,
  MapPin,
  Printer,
  Route,
  Upload,
  CloudUpload,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  ArrowLeft,
  Pencil,
  Settings2,
  Check,
} from 'lucide-react'
import { dayPlan, type Stop } from './schedule'
import { Atlas, Turns } from './Atlas'
import { trace, resolve, rooms } from './routes'
import './App.css'

const sample: Stop[] = [
  'English,D17',
  'Biology,D11',
  'Geometry,D43',
  'World History,D57',
  'Music,N02',
  'Art,E04',
  'Physical Education,Gymnasium',
  'Algebra,D39',
].map((pair, i) => {
  const [course, room] = pair.split(',')
  return { course, room, period: String(i + 1), term: 'FY', days: 'ABCD' }
})
// A numbered gym assignment can only be routed to the shared gym doors.
function location(room: string) {
  return /^GYM\s*\d*$/i.test(room.trim()) ? 'Gymnasium' : resolve(room)
}
const blank: Stop = {
  period: '1',
  room: '',
  course: '',
  term: 'FY',
  days: 'ABCD',
}
const steps = [
  [CloudUpload, 'Upload your schedule', 'Choose your PHHS schedule PDF.'],
  [Route, 'Get your route', 'Review directions between classes.'],
  [Printer, 'Print and go', 'Take your guide to school on paper.'],
] as const

function Uploader({ open }: { open: (rows: Stop[], skipped: number) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function read(file?: File) {
    if (!file || busy) return
    if (file.size > 10_000_000 || !/\.pdf$/i.test(file.name)) {
      setError('Choose a PDF up to 10 MB.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { readSchedule } = await import('./pdf')
      const { rows, skipped } = await readSchedule(file)
      open(rows, skipped)
    } catch {
      setError(
        'Couldn’t read the schedule. Try the original PHHS PDF with selectable text, or enter classes manually.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      className="uploadBox"
      onDragOver={(e) => {
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        read(e.dataTransfer.files[0])
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept=".pdf,application/pdf"
        onChange={(e) => {
          read(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <button
        disabled={busy}
        type="button"
        className={'drop ' + (drag ? 'drag' : '')}
        onClick={() => input.current?.click()}
      >
        <svg
          width="106"
          height="90"
          viewBox="0 0 106 90"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="52" cy="45" r="43" fill="#e5efff" />
          <path
            d="M29 19L66 10l14 55-41 10z"
            fill="#94bafd"
            stroke="#6098fc"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M36 14h27l14 14v42H36z"
            stroke="#2b68e8"
            strokeWidth="2.6"
            fill="white"
            strokeLinejoin="round"
          />
          <path
            d="M63 15v14h13"
            stroke="#2b68e8"
            strokeWidth="2.6"
            fill="#c2daff"
          />
          <path
            d="M45 37h22M45 45h19M45 53h11"
            stroke="#91b9ff"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="73"
            cy="65"
            r="17"
            fill="#2563eb"
            stroke="white"
            strokeWidth="2"
          />
          <path
            d="M73 73V57m-7 7 7-7 7 7"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 28l6 4m-6 9H4m85-18 4-6m-1 15 8-2"
            stroke="#538afa"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <strong>
          {busy
            ? 'Reading schedule…'
            : drag
              ? 'Drop your PDF here'
              : 'Upload your schedule'}
        </strong>
        <span>Drag and drop your PDF here</span>
        <span className="primary">
          <Upload size={19} />
          {busy ? 'Reading…' : 'Choose PDF'}
        </span>
        <small>PDF only · Up to 10 MB</small>
      </button>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <div className="privacy">
          <LockKeyhole size={15} />
          Your schedule stays on this device
        </div>
      )}
    </div>
  )
}

function Guide({
  rows,
  skipped,
  demo,
  back,
}: {
  rows: Stop[]
  skipped: number
  demo: boolean
  back: () => void
}) {
  const [allowMedia, setAllowMedia] = useState(false)
  const [settings, setSettings] = useState(false)
  const [compact, setCompact] = useState(false)
  const [allDays, setAllDays] = useState(false)
  const [activeDay, setDay] = useState('A')
  const [q, setQ] = useState(
    rows.some((s) => s.block) ? Number(rows[0].term.slice(-1)) : 1,
  )
  const [edits, setEdits] = useState<Record<string, Stop[]>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [editingActive, setEditing] = useState(!rows.length)
  const plan = (d: string) => edits[d + q] ?? dayPlan(rows, d, q)
  const days = [...'ABCD'].filter((d) => plan(d).length)
  const stops = plan(activeDay)
  const printAll = allDays && days.length > 1 && !!stops.length
  function sheet(day: string) {
    const key = day + q
    const stops = plan(day)
    const editing = day === activeDay && editingActive
    function save(next: Stop[]) {
      setEdits({ ...edits, [key]: next })
    }
    function move(i: number, j: number) {
      const copy = stops.slice()
      copy.splice(j, 0, ...copy.splice(i, 1))
      save(copy)
    }
    const trips = stops.map((stop, i) => {
      const { room, period } = stop
      const previous = i ? stops[i - 1].room : 'Main entrance'
      const from = location(previous)
      const to = location(room)
      const noteKey = JSON.stringify([key, period, previous, room])
      const note = notes[noteKey]
      const same =
        room.trim() &&
        previous.trim().toUpperCase() === room.trim().toUpperCase()

      const steps =
        note?.trim() || !to
          ? []
          : trace(from ?? 'Main entrance', to, allowMedia)
      return { ...stop, steps, from, to, previous, same, note, noteKey }
    })
    const missing = stops.filter((s) => !location(s.room))
    return (
      <section
        key={day}
        className={day === activeDay ? 'sheet' : 'sheet extraDay'}
      >
        <div className="sheetHead">
          <div>
            <div className="school">Parsippany Hills High School</div>
            <h1>{demo ? 'Sample' : 'My'} class guide</h1>
          </div>
          <div className="selectors">
            <select
              aria-label="School day"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            >
              {[...'ABCD'].map((d) => (
                <option key={d} value={d}>
                  Day {d}
                </option>
              ))}
            </select>
            <select
              aria-label="Quarter"
              value={q}
              onChange={(e) => setQ(Number(e.target.value))}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  Quarter {n}
                </option>
              ))}
            </select>
          </div>
          <b className="printOnly">
            Day {day} · Quarter {q}
          </b>
        </div>
        <Atlas
          trips={trips}
          key={JSON.stringify([key, stops, notes, allowMedia])}
        />
        {trips.some((t) =>
          t.steps.some(
            (s) =>
              s.kind === 'stairs' && s.text.includes('media center stairs'),
          ),
        ) && (
          <p className="warning">
            This route uses the media center stairs. Confirm access before
            walking.
          </p>
        )}
        <p className="note">
          Routes are approximate. Verify with staff and follow lunch
          restrictions. Start at the main entrance. Face out of each classroom
          before following directions.
        </p>
        <p className="screen">
          Check the rotation before printing. Lunch defaults to the cafeteria.
          Edits apply to Day {day}, Quarter {q} only and clear when you leave.
        </p>
        {!!skipped && (
          <p role="alert">
            {skipped} schedule row(s) couldn’t be read. Compare with your PDF
            and add any missing classes.
          </p>
        )}
        {!!missing.length && (
          <p className="warning">
            Unmapped rooms:{' '}
            {[...new Set(missing.map((s) => s.room || 'Blank'))].join(', ')}.
            Confirm with staff.
            {!editing && (
              <button onClick={() => setEditing(true)}>Edit rooms</button>
            )}
          </p>
        )}
        {editing && (
          <div className="editor">
            <h2>
              Edit Day {day} · Q{q}
            </h2>
            <p>
              Use the arrows to change the order. Select a mapped room or enter
              a room code. Add your own directions below each class in the
              guide.
            </p>
            <datalist id="rooms">
              {rooms.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            {stops.map((s, i) => (
              <div key={i} className="editRow">
                {(['period', 'course', 'room'] as const).map((field) => (
                  <input
                    key={field}
                    aria-label={field + ' ' + (i + 1)}
                    placeholder={field}
                    list={field === 'room' ? 'rooms' : undefined}
                    value={s[field]}
                    onChange={(e) =>
                      save(
                        stops.map((item, j) =>
                          j === i
                            ? {
                                ...item,
                                ...(field === 'period'
                                  ? { block: undefined, time: undefined }
                                  : {}),
                                [field]: e.target.value,
                              }
                            : item,
                        ),
                      )
                    }
                  />
                ))}
                <button
                  disabled={!i}
                  aria-label={'Move up ' + (i + 1)}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp />
                </button>
                <button
                  disabled={i === stops.length - 1}
                  aria-label={'Move down ' + (i + 1)}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  aria-label={'Remove ' + (i + 1)}
                  onClick={() => save(stops.filter((_, j) => j !== i))}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <button
              onClick={() =>
                save([...stops, { ...blank, period: String(stops.length + 1) }])
              }
            >
              <Plus />
              Add class
            </button>
          </div>
        )}
        {!stops.length && (
          <p>
            No classes for this selection. Choose another day or add a class.
          </p>
        )}
        {trips.map(
          (
            {
              period,
              course,
              room,
              block,
              time,
              from,
              to,
              previous,
              same,
              note,
              noteKey,
              steps,
            },
            i,
          ) => {
            return (
              <article key={i}>
                <div
                  className="period"
                  title={block ? 'Block ' + block : period}
                >
                  {i + 1}
                </div>
                <div>
                  <h2>
                    {time && <small>{time} · </small>}
                    {block ? 'Block ' + block + ' · ' : period + ' · '}
                    {course || 'Class'} <span>{room || 'Room unknown'}</span>
                  </h2>
                  {to === 'Gymnasium' && !resolve(room) && (
                    <p>
                      Directions cover the main gym only. Confirm your section
                      inside.
                    </p>
                  )}
                  {editing && (
                    <input
                      className="legNote"
                      aria-label={'Directions for stop ' + (i + 1)}
                      placeholder="Override with confirmed directions"
                      value={note ?? ''}
                      onChange={(e) =>
                        setNotes({ ...notes, [noteKey]: e.target.value })
                      }
                    />
                  )}
                  {note?.trim() ? (
                    <p>
                      <strong>My directions:</strong> {note}
                    </p>
                  ) : (
                    <>
                      {!from && to && (
                        <b>
                          Previous room unmapped. These directions start at the
                          main entrance.
                        </b>
                      )}
                      {steps.length ? (
                        <>
                          <div className="leg">
                            {from ?? (same ? previous : 'Main entrance')}{' '}
                            <ArrowRight size={15} /> {to ?? room}
                          </div>
                          <Turns steps={steps} />
                        </>
                      ) : (
                        <p>Room unmapped. Ask staff for directions.</p>
                      )}
                    </>
                  )}
                </div>
              </article>
            )
          },
        )}
      </section>
    )
  }
  return (
    <main
      data-media={allowMedia}
      className={compact ? 'guide compact' : 'guide'}
    >
      <div className="tools">
        <button onClick={back}>
          <ArrowLeft size={17} />
          Start over
        </button>
        <button
          className="secondary"
          onClick={() => setEditing(!editingActive)}
        >
          {editingActive ? (
            <>
              <Check />
              Done editing
            </>
          ) : (
            <>
              <Pencil />
              Edit classes
            </>
          )}
        </button>
        <button
          className="secondary"
          aria-controls="route-settings"
          aria-expanded={settings}
          onClick={() => setSettings(!settings)}
        >
          <Settings2 />
          Settings
        </button>
        <label className="printAll">
          <input
            type="checkbox"
            checked={compact}
            onChange={(e) => setCompact(e.target.checked)}
          />{' '}
          Text-only print
        </label>
        {days.length > 1 && !!stops.length && (
          <label className="printAll">
            <input
              type="checkbox"
              checked={printAll}
              onChange={(e) => setAllDays(e.target.checked)}
            />{' '}
            Print all days
          </label>
        )}
        <button
          disabled={!stops.length && !printAll}
          className="primary"
          onClick={() => window.print()}
        >
          <Printer />
          Print guide
        </button>
      </div>
      <div className="routeSettings" id="route-settings" hidden={!settings}>
        <label>
          <input
            role="switch"
            type="checkbox"
            checked={allowMedia}
            onChange={(e) => setAllowMedia(e.target.checked)}
          />
          Use media center stairs
        </label>
        <p>
          Only turn this on if you have permission to use the stairs between the
          media center and mezzanine. Applies to all days in this guide.
        </p>
      </div>
      {(printAll
        ? [...'ABCD'].filter((d) => d === activeDay || days.includes(d))
        : [activeDay]
      ).map(sheet)}
    </main>
  )
}

export default function App() {
  const [guide, setGuide] = useState<{
    rows: Stop[]
    skipped: number
    demo: boolean
  }>()
  function open(rows: Stop[], skipped = 0, demo = false) {
    setGuide({ rows, skipped, demo })
    window.scrollTo(0, 0)
  }
  function back() {
    setGuide(undefined)
    window.scrollTo(0, 0)
  }
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={back}>
            <img src="./favicon.svg" alt="" />
            Maps at the Hills
          </button>
          {!guide && (
            <>
              <a href="#how">How it works</a>
              <button
                className="secondary"
                onClick={() => open(sample, 0, true)}
              >
                <FileText />
                Sample guide
              </button>
            </>
          )}
        </nav>
      </header>
      {guide ? (
        <Guide {...guide} back={back} />
      ) : (
        <main>
          <section className="hero">
            <div className="wrap">
              <div className="intro">
                <div className="school">
                  <MapPin size={17} strokeWidth={2.5} />
                  Parsippany Hills High School
                </div>
                <h1>
                  Find your way
                  <br />
                  around <em>the Hills.</em>
                </h1>
                <p>
                  Turn your class schedule into printable, turn‑by‑turn
                  directions. No phone needed.
                </p>
              </div>
              <div className="action">
                <Uploader open={open} />
                <button className="manual" onClick={() => open([])}>
                  Enter classes manually <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </section>
          <section id="how">
            <h2>How it works</h2>
            <div className="steps">
              {steps.map(([Icon, title, desc], i) => (
                <div key={title}>
                  <span>
                    <Icon size={28} />
                  </span>
                  <div>
                    <h3>
                      {i + 1}. {title}
                    </h3>
                    <p>{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}
    </>
  )
}
