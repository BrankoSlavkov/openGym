import { componentStyles } from '../../sheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useStore } from '../../store/useStore.ts'
import { fmtDate, fmtVol, durPart } from '../../lib/format.ts'
import { sessionVolume, setsDone } from '../../lib/history.ts'
import { workoutMediaCount } from '../WorkoutMedia.tsx'
import Icon from '../Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import { DAY_NOTE_LABEL, DAY_NOTE_ICON, dayNoteOf } from '../../lib/day-notes.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { dayNoteSheet } from './DayNoteSheet.tsx'

/* shared small workout row (used in lists) */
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
        <div className="ss">
          {[
            fmtDate(w.d, true),
            ...durPart(Number(w.end) - Number(w.start)),
            setsDone(w) === 1 ? `${setsDone(w)} set` : `${setsDone(w)} sets`,
            fmtVol(sessionVolume(w, st), st.unit),
          ].join(' · ')}
        </div>
      </div>
      {mediaN > 0 && (
        <span
          className={'wrow-media ' + stylex.props(componentStyles.wrowMedia).className}
          title={mediaN === 1 ? `${mediaN} photo or video` : `${mediaN} photos or videos`}
          aria-label={mediaN === 1 ? `${mediaN} photo or video` : `${mediaN} photos or videos`}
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
export function DayNoteRow({ iso, note }: { iso: string; note: NonNullable<ReturnType<typeof dayNoteOf>> }) {
  return (
    <div className="item day-note-row" {...tappable(() => dayNoteSheet(iso))}>
      <span
        className="lrow-i"
        style={{ width: 34, height: 34, borderRadius: 8, fontSize: 19, background: 'var(--surface-3)' }}
      >
        <Icon name={note.tag ? DAY_NOTE_ICON[note.tag] : 'note'} />
      </span>
      <div className="grow">
        <div className="tt">{note.tag ? DAY_NOTE_LABEL[note.tag] : 'Day note'}</div>
        <div className="ss">{[fmtDate(iso, true), note.text].filter(Boolean).join(' · ')}</div>
      </div>
      <Icon name="chevronRight" className="chev" />
    </div>
  )
}
