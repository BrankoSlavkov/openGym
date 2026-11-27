/** @jsxImportSource @solidjs/web */
// One routine on Plan's Routines list: a tap opens its editor. Swipe (v1.3.11, Settings → Swipe
// actions): toward the start deletes with an Undo, toward the end duplicates. Edit's minus and the
// routine's own page stay the way in for a keyboard and a screen reader. migration-plan.md, C7a.
import { Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { nav } from '../../lib/nav.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { nameIn, said } from '../../lib/a11y-name.ts'
import { copyRoutine, deleteRoutine } from '../../lib/routines.ts'
import { isFavRoutine } from '../../lib/routine-favs.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { tappable } from '../../solid/tappable.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import SwipeRow from '../../components/SwipeRow.solid.tsx'
import type { Routine } from '../../lib/domain-types.ts'
import { routineSub } from './plan-model.ts'
import { deleteRoutineWithUndo } from './plan-undo.ts'
import { MiniBodyMap } from './react-plan-parts.ts'

// The swipe's other side: a copy right below the original, named the way "Copy routine" names
// one, and staying on this list rather than opening it. With its own Undo: the toast takes the
// place of any Undo still showing (one toast at a time), so the newest swipe is at least the one
// you can take back.
function duplicate(r: Routine, onCopied: (id: string) => void) {
  const copy = copyRoutine(r, 'Copy')
  const { update } = useStore.getState()
  update((s) => {
    const at = s.routines.findIndex((x) => x.id === r.id)
    s.routines.splice(at < 0 ? s.routines.length : at + 1, 0, copy)
  })
  onCopied(copy.id)
  useUI.getState().toast(`Copied as “${copy.name}”.`, {
    action: 'Undo',
    onAction: () => {
      update((s) => {
        if (s.routines.some((x) => x.id === copy.id)) deleteRoutine(s, copy.id)
      })
    },
  })
}

export default function RoutineRow(props: { r: Routine; flash: number; onCopied: (id: string) => void }) {
  const S = useStore.select((s) => s.S)
  const body = useStore.select((s) => s.S.body)
  const swipe = () => workoutControls(S()).swipeSets
  const row = () => (
    <div class="item plan-routine" {...tappable(() => nav('/plan/r/' + props.r.id))}>
      <span class="lrow-i">
        <Icon name={glyphOf(props.r.emoji)} />
      </span>
      <div class="grow">
        <div class="tt">
          <Show when={isFavRoutine(props.r)}>
            <Icon name="starFill" class="fav-star" />
          </Show>
          {props.r.name}
        </div>
        <div class="ss">{routineSub(S(), props.r, false)}</div>
      </div>
      <ReactIsland component={MiniBodyMap} props={{ routines: [props.r], body: body() }} />
      <Icon name="chevronRight" class="chev" />
    </div>
  )
  return (
    <Show when={swipe()} fallback={row()}>
      <SwipeRow
        class="swrow-item"
        copyLabel="Duplicate"
        deleteName={`Delete ${said(props.r.name)}`}
        copyName={nameIn(props.r.name, 'Duplicate')}
        onDelete={() => deleteRoutineWithUndo(props.r.id)}
        onCopy={() => duplicate(props.r, props.onCopied)}
        flash={props.flash}
      >
        {row()}
      </SwipeRow>
    </Show>
  )
}
