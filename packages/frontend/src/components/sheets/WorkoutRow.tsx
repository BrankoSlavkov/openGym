/** @jsxImportSource @solidjs/web */
/* shared small workout row (used in lists), in Solid (migration-plan.md, B1). The React one
   (WorkoutRow.tsx) stays beside it for the React screens until they convert; the text both draw is
   in workout-row-model.ts. DayNoteRow.solid.tsx is the noted day off. */
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import type { Workout } from '../../lib/domain-types.ts'
import { componentStyles } from '../../sheets.styles.ts'
import { sx } from '../../solid/sx.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import { mediaCountLabel, workoutMediaCount, workoutRowLine } from './workout-row-model.ts'

export interface WorkoutRowProps {
  w: Workout
  onClick?: () => void
  tour?: string
}

export default function WorkoutRow(props: WorkoutRowProps) {
  const st = useStore.select((s) => s.S)
  const glyph = createMemo(() => glyphOf(st().routines.find((r) => r.id === props.w.routineId)?.emoji))
  const mediaN = createMemo(() => workoutMediaCount(props.w))
  const prs = () => props.w.prs?.length ?? 0
  return (
    <div class="item" data-tour={props.tour} {...tappable(() => props.onClick?.())}>
      <span class="lrow-i" style={{ width: '34px', height: '34px', 'border-radius': '8px', 'font-size': '19px' }}>
        <Icon name={glyph()} />
      </span>
      <div class="grow">
        <div class="tt">{props.w.name}</div>
        <div class="ss">{workoutRowLine(props.w, st())}</div>
      </div>
      <Show when={mediaN() > 0}>
        <span
          {...sx('wrow-media', componentStyles.wrowMedia)}
          title={mediaCountLabel(mediaN())}
          aria-label={mediaCountLabel(mediaN())}
        >
          <Icon name="image" />
          {mediaN()}
        </span>
      </Show>
      <Show when={prs() > 0}>
        <span class="pr">
          <Icon name="trophy" />
          {prs()} PR
        </span>
      </Show>
      <Icon name="chevronRight" class="chev" />
    </div>
  )
}
