const notes = {
  select: [600],
  ready: [523, 659, 784],
  warning: [392, 262],
  next: [523, 698],
  previous: [698, 523],
  stairs: [392, 494, 587],
  finish: [523, 659, 784, 1046],
}
let context: AudioContext | undefined
// Short, quiet sine tones. Audio is created only after explicit opt-in.
export function cue(kind: keyof typeof notes) {
  try {
    const ctx = (context ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    notes[kind].forEach((hz, i) => {
      const start = ctx.currentTime + 0.01 + i * 0.085
      const oscillator = ctx.createOscillator()
      const envelope = ctx.createGain()
      oscillator.frequency.value = hz
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(0.055, start + 0.009)
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.13)
      oscillator.connect(envelope).connect(ctx.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.14)
    })
  } catch {
    /* Text and focus feedback work without Web Audio. */
  }
}
export const options = {
  sounds: 'Sound effects',
  simple: 'Text-first guide',
  large: 'Large text',
  contrast: 'High contrast',
  still: 'Reduce motion',
}
export type Preferences = Record<keyof typeof options, boolean>
const key = 'phhs-access-v1'
export function preferences(): Preferences {
  let saved: Record<string, unknown> | undefined
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? '{}')
  } catch {
    /* Storage may be disabled. */
  }
  return Object.fromEntries(
    Object.keys(options).map((k) => [k, saved?.[k] === true]),
  ) as Preferences
}
export function savePreferences(value: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Keep preferences in memory. */
  }
}
