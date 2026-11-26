/** @jsxImportSource @solidjs/web */
/* a day off with a note (#261), as History lists it between the workouts; Solid (migration-plan.md,
   B1), beside DayNoteRow in WorkoutRow.tsx for the React History until it converts. */
import { createMemo } from 'solid-js'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import { dayNoteSheet } from './DayNoteSheet.solid.tsx'
import { dayNoteRowText, type DayNote } from './workout-row-model.ts'

export default function DayNoteRow(props: { iso: string; note: DayNote }) {
  const t = createMemo(() => dayNoteRowText(props.iso, props.note))
  return (
    <div class="item day-note-row" {...tappable(() => dayNoteSheet(props.iso))}>
      <span
        class="lrow-i"
        style={{
          width: '34px',
          height: '34px',
          'border-radius': '8px',
          'font-size': '19px',
          background: 'var(--surface-3)',
        }}
      >
        <Icon name={t().icon} />
      </span>
      <div class="grow">
        <div class="tt">{t().title}</div>
        <div class="ss">{t().line}</div>
      </div>
      <Icon name="chevronRight" class="chev" />
    </div>
  )
}
