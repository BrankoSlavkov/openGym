// Tempo (#572): the editor's and the guide's working parts, for the React (Tempo.tsx) and Solid
// (tempo/*.solid.tsx) sheets alike (migration-plan.md, E1). lib/tempo.ts holds the rules; this is
// what the sheets do with them: the editor's digits, and the guide's tones, buzzes and clock.
import { queueTones, unlock, vibrate, type QueuedTone } from '../../lib/sound.ts'
import {
  normalizeTempo,
  parseTempo,
  stepAt,
  PHASES,
  PHASE_FREQ,
  type TempoAt,
  type TempoPhase,
  type TempoStep,
} from '../../lib/tempo.ts'

export const PRESETS = ['3-1-1-0', '2-0-1-0', '3-0-1-0', '4-0-1-0', '2-1-2-1', '5-0-X-0']
export const DIGIT_LABEL: Record<TempoPhase, string> = {
  down: 'Lower (s)',
  bottom: 'Pause at the bottom (s)',
  up: 'Lift (s)',
  top: 'Squeeze at the top (s)',
}
export const COUNT_IN = 3

export type Digits = Record<TempoPhase, number>
export interface EditorState {
  p: Digits
  explosive: boolean
}

/** The editor's digits for a tempo (or the default 3-0-1-0); an X lift shows 1 under the X. */
export function editorState(value: string | null | undefined): EditorState | null {
  const q = parseTempo(value)
  if (!q) return null
  const explosive = q.x.includes('up')
  return { explosive, p: { down: q.down, bottom: q.bottom, up: explosive ? 1 : q.up, top: q.top } }
}
export const startState = (value: string | null | undefined): EditorState =>
  editorState(value) || { explosive: false, p: { down: 3, bottom: 0, up: 1, top: 0 } }

/** The dashed tempo the digits make. */
export const tempoOfDigits = (p: Digits, explosive: boolean) =>
  normalizeTempo(PHASES.map((ph) => (ph === 'up' && explosive ? 'X' : String(p[ph]))).join('-'))

/** A typed or stepped digit, kept to 0 to 9. */
export const clampDigit = (v: number) => Math.max(0, Math.min(9, Math.round(v) || 0))

/** The guide's reps: the planned ones (8 without), kept to 1 to 50. */
export const startReps = (planned: number) => Math.max(1, Math.min(50, Math.round(planned) || 8))
export const clampReps = (v: number) => Math.max(1, Math.min(50, Math.round(v) || 1))

/**
 * Starts the guide: every tone is queued in Web Audio now, inside the tap, so it plays on the audio
 * clock (a phone that locks or a tab in the background still hears each phase), and a buzz is set
 * for each phase. Returns when the first rep starts and the call that silences what is left.
 */
export function startGuide(steps: readonly TempoStep[], soundOn: boolean, buzzOn: boolean) {
  unlock(soundOn)
  const at0 = Date.now() + COUNT_IN * 1000
  const last = steps[steps.length - 1]
  const end = last ? last.at + last.sec : 0
  const silence = queueTones(soundOn, [
    ...Array.from({ length: COUNT_IN }, (_, i): QueuedTone => [440, 0.08, i]),
    ...steps.map((s): QueuedTone => [
      PHASE_FREQ[s.phase],
      s.phase === 'up' || s.phase === 'down' ? 0.14 : 0.09,
      COUNT_IN + s.at,
    ]),
    [1047, 0.3, COUNT_IN + end],
  ])
  const timers: ReturnType<typeof setTimeout>[] = []
  if (buzzOn)
    for (const s of steps)
      timers.push(setTimeout(() => vibrate(s.phase === 'up' ? [40, 60, 40] : 40), COUNT_IN * 1000 + s.at * 1000))
  return {
    at0,
    stop: () => {
      for (const id of timers) clearTimeout(id)
      silence()
    },
  }
}

export interface GuideView {
  countIn: number | null
  at: Extract<TempoAt, { done: false }> | null
  done: boolean
}

/** Where the guide is at `now`, started at `t0` (null: not started). */
export function guideView(t0: number | null, now: number, steps: readonly TempoStep[]): GuideView {
  if (t0 == null) return { countIn: null, at: null, done: false }
  const elapsed = (now - t0) / 1000
  if (elapsed < 0) return { countIn: Math.ceil(-elapsed), at: null, done: false }
  const where = stepAt(steps, elapsed)
  return where.done ? { countIn: null, at: null, done: true } : { countIn: null, at: where, done: false }
}
