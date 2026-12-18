import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Headphones,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  RotateCcw,
  Download,
} from 'lucide-react'
import {
  expandDistances,
  speechParts,
  readingPlan,
  type ReadingTrip,
} from './reading'
import { cue } from './sound'

function localVoice() {
  if (
    typeof window === 'undefined' ||
    !window.speechSynthesis ||
    !window.SpeechSynthesisUtterance
  )
    return
  return window.speechSynthesis
    .getVoices()
    .find((v) => v.localService && /^en([-_]|$)/i.test(v.lang))
}

export default function Reader({
  trips,
  day,
  q,
  skipped,
  sounds,
}: {
  trips: ReadingTrip[]
  day: string
  q: number
  skipped: number
  sounds: boolean
}) {
  const { stops, lines, preface, transcript } = readingPlan(
    trips,
    day,
    q,
    skipped,
  )
  const [index, setPosition] = useState(0)
  const [rate, speed] = useState(1)
  const [state, setStatus] = useState<
    'idle' | 'reading' | 'paused' | 'single' | 'done' | 'error'
  >('idle')
  const [available, enable] = useState(() => !!localVoice())
  const current = lines[index]
  const playing = state === 'reading' || state === 'single'
  const active = useRef<SpeechSynthesisUtterance | null>(null)
  const soundsOn = useRef(sounds)
  useEffect(() => {
    soundsOn.current = sounds
  }, [sounds])

  // Ignore late completion events after a skip, stop or a new guide.
  const cancel = useCallback(() => {
    if (active.current) {
      active.current = null
      window.speechSynthesis.cancel()
    }
  }, [])
  const stop = useCallback(() => {
    cancel()
    setStatus('idle')
    setPosition(0)
  }, [cancel, setStatus, setPosition])
  useEffect(() => {
    const synth = window.speechSynthesis
    const update = () => enable(!!localVoice())
    synth?.addEventListener?.('voiceschanged', update)
    function silence() {
      if (active.current) {
        cancel()
        setStatus('paused')
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && active.current) stop()
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('beforeprint', silence)
    window.addEventListener('pagehide', silence)
    return () => {
      synth?.removeEventListener?.('voiceschanged', update)
      window.removeEventListener('keydown', escape)
      window.removeEventListener('beforeprint', silence)
      window.removeEventListener('pagehide', silence)
      cancel()
    }
  }, [cancel, stop])
  function read(i: number, continuous: boolean, first = true) {
    cancel()
    const local = localVoice()
    if (!local) {
      enable(false)
      setStatus('error')
      return
    }
    const voice = local
    const line = lines[i]
    const text = [
      first && continuous && i === 0 ? preface : '',
      first || line.step === 0 ? line.heading : '',
      line.text,
    ]
      .filter(Boolean)
      .join(' ')
    const parts = speechParts(text)
    setPosition(i)
    setStatus(continuous ? 'reading' : 'single')
    if (soundsOn.current && line.stairs) cue('stairs')
    function speak(part: number) {
      const utterance = new SpeechSynthesisUtterance(parts[part])
      utterance.voice = voice
      utterance.lang = voice.lang
      utterance.rate = rate
      active.current = utterance
      utterance.onend = () => {
        if (active.current !== utterance) return
        active.current = null
        if (part + 1 < parts.length) {
          speak(part + 1)
          return
        }
        if (continuous && i + 1 < lines.length) {
          if (soundsOn.current && lines[i + 1].step === 0) cue('next')
          read(i + 1, true, false)
        } else {
          if (soundsOn.current && continuous) cue('finish')
          setStatus(continuous ? 'done' : 'idle')
        }
      }
      utterance.onerror = () => {
        if (active.current === utterance) {
          active.current = null
          setStatus('error')
        }
      }
      try {
        window.speechSynthesis.speak(utterance)
      } catch {
        active.current = null
        setStatus('error')
      }
    }
    speak(0)
  }

  function move(i: number) {
    if (i < 0 || i >= lines.length) return
    if (sounds) cue(i < index ? 'previous' : 'next')
    if (playing) read(i, state === 'reading')
    else {
      setPosition(i)
      setStatus('idle')
    }
  }
  function download() {
    const link = document.createElement('a')
    link.download = 'Mysomap-Day-' + day + '-Q' + q + '.txt'
    const url = URL.createObjectURL(
      new Blob([expandDistances(transcript)], {
        type: 'text/plain;charset=utf-8',
      }),
    )
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  return (
    <section
      className="reader screen"
      aria-labelledby="listen-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          stop()
          return
        }
        if (
          !(e.target instanceof HTMLButtonElement) ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey
        )
          return
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          move(index + (e.key === 'ArrowLeft' ? -1 : 1))
        }
      }}
    >
      <div className="readerTop">
        <h2 id="listen-title" tabIndex={-1}>
          <Headphones />
          Listen to your guide
        </h2>
        <button onClick={download}>
          <Download />
          Save text guide
        </button>
      </div>
      <p id="reader-help">
        Plan ahead with school staff. Routes are approximate and may include
        stairs. There’s no live tracking or obstacle detection.
      </p>
      <div className="readerOptions">
        <label>
          Start at
          <select
            value={current.stop}
            onChange={(e) => {
              const i = lines.findIndex(
                (l) => l.stop === Number(e.target.value),
              )
              cancel()
              setStatus('idle')
              setPosition(i)
            }}
          >
            {stops.map((s, i) => (
              <option key={i} value={i}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        {available && (
          <label>
            Voice speed
            <select
              value={rate}
              onChange={(e) => {
                cancel()
                setStatus('idle')
                speed(Number(e.target.value))
              }}
            >
              {[0.65, 0.8, 1, 1.25, 1.5, 2].map((v) => (
                <option key={v} value={v}>
                  {v}×
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div
        className="nowReading"
        aria-live={playing ? 'off' : 'polite'}
        aria-atomic="true"
      >
        <span>{current.heading}</span>
        <strong>{expandDistances(current.text)}</strong>
      </div>
      <div className="readerActions">
        {available && (
          <button
            className="primary"
            aria-describedby="reader-help"
            onClick={() => {
              if (playing) {
                cancel()
                setStatus('paused')
              } else read(state === 'done' ? 0 : index, true)
            }}
          >
            {playing ? (
              <>
                <Pause />
                Pause
              </>
            ) : (
              <>
                <Play />
                {state === 'paused'
                  ? 'Resume'
                  : state === 'done'
                    ? 'Play again'
                    : 'Play guide'}
              </>
            )}
          </button>
        )}
        <button aria-disabled={index === 0} onClick={() => move(index - 1)}>
          <SkipBack />
          Previous step
        </button>
        {available && (
          <button onClick={() => read(index, false)}>
            <RotateCcw />
            Read step
          </button>
        )}
        <button
          aria-disabled={index === lines.length - 1}
          onClick={() => move(index + 1)}
        >
          Next step
          <SkipForward />
        </button>
        <button onClick={stop}>
          <Square />
          Stop
        </button>
      </div>
      <p className="readerHint" role="status">
        {!available
          ? 'No on-device English voice found. Use the step buttons with a screen reader or save the text guide.'
          : state === 'error'
            ? 'Speech stopped unexpectedly. Try Play guide or use the text guide.'
            : state === 'done'
              ? 'End of guide.'
              : state === 'paused'
                ? 'Paused. Resume repeats the current step.'
                : 'Play reads from here to the end. Use left or right on the buttons to change steps. Escape stops playback. Read step speaks just one instruction.'}
      </p>
    </section>
  )
}
