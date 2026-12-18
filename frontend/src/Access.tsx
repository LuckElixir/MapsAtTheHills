import { useRef } from 'react'
import { Accessibility, Check, X } from 'lucide-react'
import { cue, options, savePreferences, type Preferences } from './sound'

const detail = {
  sounds: 'Hear short tones for controls, guide creation, steps and errors.',
  simple:
    'Replace the maps and image buttons with numbered directions on screen. Printing has its own setting.',
  large: 'Enlarge text and controls for easier reading.',
  contrast: 'Use stronger contrast and more visible outlines.',
  still: 'Turn off transitions and route animations.',
}
export default function Access({
  prefs,
  change,
}: {
  prefs: Preferences
  change: (value: Preferences) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        aria-label="Accessibility and sound"
        aria-haspopup="dialog"
        className="accessButton"
        onClick={() => ref.current?.showModal()}
      >
        <Accessibility />
        <span>Accessibility</span>
      </button>
      <dialog ref={ref} className="accessPanel" aria-labelledby="access-title">
        <div className="accessTop">
          <h2 id="access-title">Accessibility and sound</h2>
          <button
            aria-label="Close accessibility settings"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>
          These preferences apply on this device. Play guide and Read step use
          an on-device English voice when available.
        </p>
        {(Object.keys(options) as (keyof Preferences)[]).map((k) => (
          <div key={k}>
            <label className="accessChoice">
              <input
                type="checkbox"
                role="switch"
                checked={prefs[k]}
                aria-describedby={'about-' + k}
                onChange={(e) => {
                  const next = { ...prefs, [k]: e.target.checked }
                  change(next)
                  savePreferences(next)
                  if (next.sounds) cue(k === 'sounds' ? 'ready' : 'select')
                }}
              />
              {options[k]}
            </label>
            <p id={'about-' + k}>{detail[k]}</p>
          </div>
        ))}
        <button className="primary" onClick={() => ref.current?.close()}>
          <Check />
          Done
        </button>
      </dialog>
    </>
  )
}
