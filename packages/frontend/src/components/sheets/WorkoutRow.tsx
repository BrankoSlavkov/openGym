import { componentStyles } from '../../sheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useStore } from '../../store/useStore.ts'
import Icon from '../Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { dayNoteSheet } from './solid-sheets-lazy.ts'
import {
  dayNoteRowText,
  mediaCountLabel,
  workoutMediaCount,
  workoutRowLine,
  type DayNote,
} from './workout-row-model.ts'

/* shared small workout row (used in lists). The Solid side is WorkoutRow.solid.tsx; React stays for
   the React screens that draw it (History, Stats, the calendar sheet) until they convert. */
export interface WorkoutRowProps {
  w: Workout
  onClick?: () => void
  tour?: string
}
export function WorkoutRow({ w, onClick, tour }: WorkoutRowProps) {
  const st = useStore((s) => s.S)
  const glyph = glyphOf(st.routines.find((r) => r.id === w.routineId)?.emoji)
  const mediaN = workoutMediaCount(w)
  return (
    <div className="item" data-tour={tour} {...tappable(onClick)}>
      <span className="lrow-i" style={{ width: 34, height: 34, borderRadius: 8, fontSize: 19 }}>
        <Icon name={glyph} />
      </span>
      <div className="grow">
        <div className="tt">{w.name}</div>
        <div className="ss">{workoutRowLine(w, st)}</div>
      </div>
      {mediaN > 0 && (
        <span
          className={'wrow-media ' + stylex.props(componentStyles.wrowMedia).className}
          title={mediaCountLabel(mediaN)}
          aria-label={mediaCountLabel(mediaN)}
        >
          <Icon name="image" />
          {mediaN}
        </span>
      )}
      {w.prs && w.prs.length > 0 && (
        <span className="pr">
          <Icon name="trophy" />
          {w.prs.length} PR
        </span>
      )}
      <Icon name="chevronRight" className="chev" />
    </div>
  )
}

/* a day off with a note (#261), as History lists it between the workouts */
export function DayNoteRow({ iso, note }: { iso: string; note: DayNote }) {
  const t = dayNoteRowText(iso, note)
  return (
    <div className="item day-note-row" {...tappable(() => dayNoteSheet(iso))}>
      <span
        className="lrow-i"
        style={{ width: 34, height: 34, borderRadius: 8, fontSize: 19, background: 'var(--surface-3)' }}
      >
        <Icon name={t.icon} />
      </span>
      <div className="grow">
        <div className="tt">{t.title}</div>
        <div className="ss">{t.line}</div>
      </div>
      <Icon name="chevronRight" className="chev" />
    </div>
  )
}
