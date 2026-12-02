// How a kept proposal is named: in its recap in the thread, in the history and on its own sheet.
import { fmtDate, isoOf } from '../../lib/format.ts'
import type { LogView } from './proposal-data.ts'

export const kindLabel = (kind: string | undefined) =>
  kind === 'create'
    ? 'Plan'
    : kind === 'debrief'
      ? 'Workout debrief'
      : kind === 'adapt'
        ? 'For this workout'
        : 'Suggestions'

export const suggestions = (n: number) => (n === 1 ? `${n} suggestion` : `${n} suggestions`)
export const acceptedIn = (e: LogView) => e.decisions.filter((d) => d.status === 'accepted').length
const scoreOf = (e: LogView) => (e.score != null ? ` · ${e.score}/10` : '')

export const recapTitle = (e: LogView) =>
  e.kind === 'create'
    ? e.bundle?.name || 'Coach plan'
    : e.kind === 'debrief'
      ? (e.workout.name || 'Workout') + scoreOf(e)
      : suggestions(e.decisions.length)

/** What became of it, and how the badge is coloured; a debrief has nothing to decide. */
export function recapState(e: LogView): { cls: 'yes' | 'no' | 'mix'; text: string } | null {
  if (e.kind === 'debrief') return null
  if (e.dismissed) return { cls: 'no', text: 'Declined' }
  if (e.kind === 'create') return { cls: 'yes', text: 'Imported' }
  const acc = acceptedIn(e)
  const rej = e.decisions.length - acc
  return rej ? { cls: 'mix', text: `${acc} accepted · ${rej} declined` } : { cls: 'yes', text: `${acc} accepted` }
}

const ICONS: Record<string, [icon: string, tint: string] | undefined> = {
  create: ['clipboard', 'var(--indigo)'],
  review: ['sparkles', 'var(--acc)'],
  debrief: ['checkCircle', 'var(--green)'],
  revert: ['reset', 'var(--blue)'],
  adapt: ['dumbbell', 'var(--orange)'],
}

/** The entry as a row of the history. */
export function historyRow(e: LogView) {
  const [icon, tint] = ICONS[e.kind ?? ''] || ['sparkles', 'var(--acc)']
  const n = e.decisions.length
  const acc = acceptedIn(e)
  const title =
    e.kind === 'create'
      ? (e.bundle?.name || 'Coach plan') + (e.iteration > 1 ? ` · ${`Revision ${e.iteration}`}` : '')
      : e.kind === 'debrief'
        ? `Debrief: ${e.workout.name || 'Workout'}` + scoreOf(e)
        : e.kind === 'revert'
          ? 'Reverted the last Coach changes.'
          : suggestions(n)
  const subtitle =
    fmtDate(isoOf(new Date(e.at ?? 0))) +
    ' · ' +
    (e.kind === 'debrief'
      ? String(e.summary || '').slice(0, 60)
      : e.dismissed
        ? 'Declined'
        : e.kind === 'create'
          ? 'Imported'
          : e.kind === 'revert'
            ? ''
            : `${acc} accepted · ${n - acc} declined`)
  return { icon, tint, title, subtitle }
}
