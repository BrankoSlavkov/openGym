/** @jsxImportSource @solidjs/web */
// Three ways out when the day already has a workout. Replacing with several on that day means
// picking which one; the rest of the day is left alone. A workout with photos or videos says they
// come along (completeBackfill moves them). migration-plan.md, B4; was in LogPastWorkout.tsx.
import { For, Show } from 'solid-js'
import type { Workout } from '../../../lib/domain-types.ts'
import { fmtDate } from '../../../lib/format.ts'
import { workoutMediaOf } from '../../../lib/media-refs.ts'
import Button from '../../Button.solid.tsx'

export interface SameDayChoiceProps {
  iso: string
  existing: Workout[]
  onReplace: (id: string | null) => void
  onAdd: () => void
  close: () => void
}

export default function SameDayChoice(props: SameDayChoiceProps) {
  return (
    <div style={{ 'text-align': 'center', padding: '4px 0' }}>
      <h3 style={{ 'margin-bottom': '8px' }}>{fmtDate(props.iso, true)}</h3>
      <div class="muted" style={{ 'margin-bottom': '18px', 'line-height': '1.5' }}>
        There is already a workout on that day.
      </div>
      <For each={props.existing}>
        {(w) => {
          const n = workoutMediaOf(w, Infinity).length
          return (
            <div style={{ 'margin-bottom': '8px' }}>
              <button class="btn danger" onClick={() => props.onReplace(w.id ?? null)}>
                {props.existing.length > 1 ? 'Replace' + ' · ' + w.name : 'Replace'}
              </button>
              <Show when={n > 0}>
                <div class="small dim samed-media" style={{ 'margin-top': '4px' }}>
                  {n === 1
                    ? 'Its photo or video moves to the new workout.'
                    : `Its ${n} photos or videos move to the new workout.`}
                </div>
              </Show>
            </div>
          )
        }}
      </For>
      <button class="btn primary" onClick={() => props.onAdd()}>
        Add as second workout
      </button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </div>
  )
}
