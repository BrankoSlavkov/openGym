// "Ask the Coach" mid-workout, the parts without a screen (migration-plan.md, D6; was
// WorkoutCoachSheet.tsx): the reasons, a change as one line, and what Apply and Not now do.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtRest } from '../../lib/duration.ts'
import { appendLog, exTitle } from '../../lib/coach.ts'
import { adaptLogEntry, applyAdapt } from '../../lib/coach-adapt.ts'
import { jobErrorText } from '../../lib/coach-errors.ts'
import type { AdaptChange, AdaptProposal } from '../../lib/coach-adapt.ts'
import type { PostCoachAdaptBodyReason } from '../../generated/models/index.ts'
import { resolvePending } from '../coach/coach-requests.ts'

export type AdaptReason = PostCoachAdaptBodyReason
/** Each reason, its icon and its label, in the order they are offered. */
export const ADAPT_REASONS: readonly [reason: AdaptReason, icon: string, label: string][] = [
  ['pain', 'warning', 'It hurts'],
  ['busy', 'clock', 'Machine’s taken'],
  ['short', 'timer', 'Short on time'],
  ['great', 'bolt', 'Feeling great'],
  ['tired', 'moon', 'Running on empty'],
  ['other', 'chat', 'Something else'],
]
export const adaptReasonOf = (r: unknown): AdaptReason | null => ADAPT_REASONS.find(([k]) => k === r)?.[0] ?? null

/** One change as a line a tired person reads between sets. */
export function adaptTitle(c: AdaptChange) {
  const ex = c.exId ? exTitle(c.exId) : ''
  switch (c.type) {
    case 'swap':
      return `Swap ${ex} for ${exTitle(c.to ?? '')}`
    case 'sets':
      return c.sets === 0 ? `${ex}: no more sets today` : `${ex}: ${c.sets} sets left instead of ${c.before ?? '?'}`
    case 'reps':
      return `${ex}: ${c.reps} reps a set`
    case 'weight':
      return `${ex}: weight ${((c.pct ?? 0) > 0 ? '+' : '−') + Math.abs(c.pct ?? NaN) + '%'}`
    case 'add':
      return `Add ${exTitle(c.to ?? '')}` + ' · ' + (c.sec ? `${c.sets} × ${c.sec} s` : `${c.sets} × ${c.reps}`)
    case 'skip':
      return `Skip the rest of ${ex}`
    case 'move':
      return c.place === 'next' ? `Do ${ex} next` : `Do ${ex} last`
    case 'rest':
      return c.rest && c.rest > 0 ? `${ex}: rest ${fmtRest(c.rest)}` : `${ex}: no rest timer`
    default:
      return c.type
  }
}

/** Applies the ticked changes to the running session in one update, and tells the server. */
export function applyAdaptChanges(p: AdaptProposal, ids: readonly string[], shown: readonly AdaptChange[]) {
  const ui = useUI.getState()
  ui.stopWork?.()
  // A running rest belongs to an exercise (timer.forIdx); a skip or a move shifts the indexes.
  const rest = ui.timer
  const owner = rest?.forIdx != null ? useStore.getState().S.active?.entries?.[rest.forIdx]?.id : null
  let applied: string[] = []
  useStore.getState().update((s) => {
    applied = applyAdapt(s, p, ids).applied
    if (applied.length) appendLog(s, { ...adaptLogEntry(p, applied) })
  })
  if (owner) {
    const at = (useStore.getState().S.active?.entries || []).findIndex((e) => e.id === owner)
    const t = useUI.getState().timer
    if (at >= 0 && t) useUI.setState({ timer: { ...t, forIdx: at } })
  }
  resolvePending({
    accepted: applied,
    rejected: shown.filter((c) => !applied.includes(c.id)).map((c) => c.id),
  }).catch(() => {})
  ui.toast(
    applied.length
      ? applied.length === 1
        ? `${applied.length} change made to this workout`
        : `${applied.length} changes made to this workout`
      : 'Nothing could be applied any more.',
  )
}

/** Turns the proposal down: kept in the log, nothing changed. */
export function dismissAdapt(p: AdaptProposal) {
  useStore.getState().update((s) => {
    appendLog(s, { ...adaptLogEntry(p, [], { dismissed: true }) })
  })
  resolvePending({ dismissed: true }).catch(() => {})
}

/** The line for a request that was refused: by the server's code (`data.code`), else its message. */
export function adaptErrorText(e: unknown): string {
  const d = e && typeof e === 'object' && 'data' in e ? e.data : null
  const code = d && typeof d === 'object' && 'code' in d && typeof d.code === 'string' ? d.code : null
  if (code) return jobErrorText(code)
  const message = e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e.message : ''
  return message || 'Something went wrong on the server.'
}
