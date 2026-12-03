/** @jsxImportSource @solidjs/web */
// The next rung of a skill ladder, in Solid (LadderNext.tsx is the React one): what it is, and Swap in
// routine, which puts it in this exercise's slot from the next session on (today stays as it is).
import { createMemo, createSignal, Show } from 'solid-js'
import type { LiveEntry } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { replaceSlotExercise } from '../../lib/routines.ts'
import { sx } from '../../solid/sx.ts'
import { styles, componentStyles } from '../Workout.styles.ts'

export default function LadderNext(props: { entry: LiveEntry; next: string }) {
  const routines = useStore.select((s) => s.S.routines)
  const routine = createMemo(() => (props.entry?.rid ? (routines() || []).find((r) => r.id === props.entry.rid) : null))
  const slot = createMemo(() => {
    const r = routine()
    return r ? r.ex.findIndex((x) => x.id === props.entry.id) : -1
  })
  const [done, setDone] = createSignal(false)
  const swap = () => {
    const { entry, next } = props
    useStore.getState().update((s) => {
      const r = (s.routines || []).find((x) => x.id === entry.rid)
      const i = r ? r.ex.findIndex((x) => x.id === entry.id) : -1
      const cur = r?.ex[i]
      if (!r || !cur) return
      // Back to the bottom of the range on the new rung, the rule kept.
      r.ex[i] = { ...replaceSlotExercise(cur, next, s, r.id), prog: cur.prog || 'ladder' }
    })
    setDone(true)
    useUI.getState().toast(`${exerciseNameText(EXIDX[next])} is in ${routine()?.name} from next time.`)
  }
  return (
    <div {...sx('ladder-next', componentStyles.ladderNext)} data-ladder-next={props.next}>
      <Icon name="stairs" class={sx('ladder-next-i', styles.ladderNextI).class} />
      <span class="grow">
        <span class="small dim">Next rung</span>
        <b>{exerciseNameText(EXIDX[props.next])}</b>
      </span>
      <Show when={slot() >= 0 && !done()}>
        <Button size="sm" variant="tinted" onClick={swap}>
          Swap in routine
        </Button>
      </Show>
      <Show when={done()}>
        <Icon name="check" class={sx('ladder-next-ok', styles.ladderNextOk).class} />
      </Show>
    </div>
  )
}
