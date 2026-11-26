import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { exOr } from '../../lib/exercises.ts'
import { fmtDate } from '../../lib/format.ts'
import { RECOVERY_ICON } from '../../lib/recovery-sessions.ts'
import { DAY_NOTE_ICON } from '../../lib/day-notes.ts'
import { NOTE_KIND_ICON, NOTE_KIND_LABEL, type JournalNote } from '../../lib/journal.ts'

export const noteHeadClass = (n: JournalNote) => (n.exId ? exerciseNameClass(exOr(n.exId)) : undefined)
export const exName = (id: string) => exerciseNameFor(exOr(id))
export const monthLabel = (ym: string) =>
  new Date(ym + '-15T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
export const noteIcon = (n: JournalNote) =>
  n.kind === 'recovery'
    ? (n.recKind ? RECOVERY_ICON[n.recKind] : null) || 'sparkles'
    : n.kind === 'day' && n.tag
      ? DAY_NOTE_ICON[n.tag]
      : NOTE_KIND_ICON[n.kind]
// The note's heading: its exercise, its workout, its quick pick or its kind.
export function noteHead(n: JournalNote) {
  if (n.exId) return exName(n.exId)
  if (n.kind === 'workout') return n.title || 'Workout'
  if (n.kind === 'body') return 'Check-in'
  if (n.kind === 'gym') return n.title || 'My gym'
  return n.title ? n.title : NOTE_KIND_LABEL[n.kind]
}
// What sits under it: where and when.
export function noteSub(n: JournalNote) {
  const bits = []
  if (n.d) bits.push(fmtDate(n.d, true))
  if (n.kind === 'set') bits.push(`Set ${n.setNo}`)
  if (n.kind === 'exercise' || n.kind === 'set') bits.push(n.title)
  if (n.kind === 'standing') bits.push('Every session')
  if (n.kind === 'tip') bits.push(`In ${n.title}`)
  if (n.kind === 'gym') bits.push(n.exId ? `At ${n.title || 'My gym'}` : 'Every workout here')
  if (n.pinned) bits.push('Shown next time')
  return bits.filter(Boolean).join(' · ')
}
