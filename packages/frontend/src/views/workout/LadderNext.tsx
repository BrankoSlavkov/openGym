import * as stylex from '@stylexjs/stylex'
import { styles, componentStyles } from '../Workout.styles.ts'
import { useState } from 'react'
import type { LiveEntry } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { replaceSlotExercise } from '../../lib/routines.ts'

// The next rung of a skill ladder, offered under the progression line: what it is, and Swap in
// routine, which puts it in this exercise's slot from the next session on (today stays as it is).
export default function LadderNext({ entry, next }: { entry: LiveEntry; next: string }) {
  const update = useStore((s) => s.update)
  const live = useStore((s) => s.S)
  const routine = entry?.rid ? (live.routines || []).find((r) => r.id === entry.rid) : null
  const slot = routine ? routine.ex.findIndex((x) => x.id === entry.id) : -1
  const [done, setDone] = useState(false)
  const swap = () => {
    update((s) => {
      const r = (s.routines || []).find((x) => x.id === entry.rid)
      const i = r ? r.ex.findIndex((x) => x.id === entry.id) : -1
      const cur = r?.ex[i]
      if (!r || !cur) return
      // Back to the bottom of the range on the new rung, the rule kept.
      r.ex[i] = { ...replaceSlotExercise(cur, next, s, r.id), prog: cur.prog || 'ladder' }
    })
    setDone(true)
    useUI.getState().toast(`${exerciseNameText(EXIDX[next])} is in ${routine?.name} from next time.`)
  }
  return (
    <div className={'ladder-next ' + stylex.props(componentStyles.ladderNext).className} data-ladder-next={next}>
      <Icon name="stairs" className={'ladder-next-i ' + stylex.props(styles.ladderNextI).className} />
      <span className="grow">
        <span className="small dim">Next rung</span>
        <b>{exerciseNameText(EXIDX[next])}</b>
      </span>
      {slot >= 0 && !done && (
        <Button size="sm" variant="tinted" onClick={swap}>
          Swap in routine
        </Button>
      )}
      {done && <Icon name="check" className={'ladder-next-ok ' + stylex.props(styles.ladderNextOk).className} />}
    </div>
  )
}
