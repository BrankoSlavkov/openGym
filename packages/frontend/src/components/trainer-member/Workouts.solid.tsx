/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import type { Levels, MemberDetail } from '../trainer-types.ts'
import { Button } from '../ui.solid.ts'
import { WorkoutCard } from './WorkoutCard.solid.tsx'
import type { WorkoutHandler } from './types.ts'

export function Workouts(props: {
  d: MemberDetail
  onComment: WorkoutHandler
  onEdit: WorkoutHandler
  onLog: (() => void) | null | undefined
  onMore: (() => void) | null | undefined
  more: boolean | undefined
  levels: Levels
}) {
  const list = createMemo(() => props.d.workouts?.list || [])

  return (
    <>
      <Show when={!list().length}>
        <p class="tr-empty">No workouts yet. Everyone starts somewhere.</p>
      </Show>
      <Show when={props.onLog}>
        <Button variant="tinted" icon="plus" onClick={() => props.onLog?.()}>
          {props.levels.workouts === 'apply' ? 'Log a workout' : 'Suggest a workout'}
        </Button>
      </Show>
      <For each={list()}>
        {(w) => (
          <WorkoutCard
            w={w}
            d={props.d}
            comments={props.d.comments || []}
            onComment={props.onComment}
            onEdit={props.onEdit}
          />
        )}
      </For>
      <Show when={list().length > 0 && props.d.workouts?.next && props.onMore}>
        <Button onClick={() => props.onMore?.()} disabled={props.more}>
          Show older
        </Button>
      </Show>
    </>
  )
}
