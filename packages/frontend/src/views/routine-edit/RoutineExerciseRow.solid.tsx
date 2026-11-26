/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { styles } from '../RoutineEdit.styles.ts'
import { sx } from '../../solid/sx.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { exOr } from '../../lib/exercises.ts'
import { exAvailable } from '../../lib/equipment.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn, said } from '../../lib/a11y-name.ts'
import { moveRoutineEntry, exLine } from '../../lib/history.ts'
import Thumb from '../../components/Thumb.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import SwipeRow from '../../components/SwipeRow.solid.tsx'
import { speedUnitOf } from '../../lib/speed.ts'
import { viewTarget, exUnitOf } from '../../lib/ex-unit.ts'
import type { Routine, RoutineSlot } from '../../lib/domain-types.ts'
import type { DragView } from './reorder.ts'
import { removeRoutineExercise } from './remove-exercise.ts'
import { openSlotConfig, type RoutineEdits } from './routine-edits.ts'
import SupersetLabel from './SupersetLabel.solid.tsx'

interface RoutineExerciseRowProps {
  r: Routine
  e: RoutineSlot
  i: number
  S: ProfileState
  /** Whether an equipment profile is active, so a missing piece gets its warning. */
  profile: boolean
  inSS: boolean
  ssPos: string | undefined
  /** The first row of a group, which carries the group's label. */
  unitFirst: boolean
  unit: number[] | undefined
  drag: DragView | null
  swipe: boolean
  lifted: () => boolean
  edits: RoutineEdits
}
// One exercise in the routine's list: its sheet, the superset link, the Move buttons, the swipe.
// The list draws one per place (keyed by index, as before), so `i` is fixed and `e` follows the slot.
export default function RoutineExerciseRow(props: RoutineExerciseRowProps) {
  // An unresolvable id is shown rather than skipped — hiding it left an entry you
  // could neither see nor delete, but that still turned up in the workout.
  const ex = createMemo(() => exOr(props.e.id))
  const noEquip = () => props.profile && !exAvailable(props.S, ex())
  const linkedPrev = () => props.i > 0 && !!props.e.sg && props.r.ex[props.i - 1]?.sg === props.e.sg
  // At a superset's edge an arrow takes the exercise out of it rather than past a neighbour.
  const leavesUp = () => props.inSS && !linkedPrev()
  const leavesDown = () => props.inSS && props.r.ex[props.i + 1]?.sg !== props.e.sg
  const isDragging = () => {
    const d = props.drag
    return !!d && props.i >= (d.first ?? Infinity) && props.i <= (d.last ?? -Infinity)
  }
  const removeHere = () => removeRoutineExercise(props.edits.id, props.i)
  // What the row's buttons are called (P4): the exercise, with its place in the routine when
  // the same exercise is in it twice, so no two rows share a "Move up".
  const rowName = createMemo(() =>
    props.r.ex.filter((x) => x.id === props.e.id).length > 1
      ? `${props.i + 1}. ${exerciseNameText(ex())}`
      : exerciseNameText(ex()),
  )
  // A tap anywhere on the row opens the exercise's sheet; its Remove is the keyboard's way to take
  // it out. The row itself is no button (it holds the link and Move buttons, which a screen reader
  // would lose inside one): the name is, a real <button> stretched over the row (.tap-main), with
  // the rail's buttons above it. The long press treats it as the row (data-row-open, reorder-gesture.ts).
  const openEx = () => openSlotConfig(props.edits, props.r, props.i, removeHere)
  const item = () => (
    <div class={'item tap-host' + (props.inSS ? ' in-ss' : '')}>
      {/* Shown on pointer devices only (index.css .routine-grip); the Move buttons and the
              long press stay the way in for a keyboard and a finger. */}
      <span class="routine-grip" data-drag-handle aria-hidden="true" title="Reorder exercises">
        <Icon name="grip" />
      </span>
      <Show when={props.ssPos}>
        {(pos) => (
          <span {...sx('ss-pos', styles.ssPos)} aria-label={`Superset position ${pos()}`}>
            {pos()}
          </span>
        )}
      </Show>
      <Thumb ex={ex()} />
      <button type="button" class="grow item-open tap-main" data-row-open aria-haspopup="dialog" onClick={openEx}>
        <span class={`tt ${exerciseNameClass(ex())}`}>{exerciseNameFor(ex())}</span>
        <span class="ss">
          {exLine(viewTarget(props.S, props.e.id, props.e), exUnitOf(props.S, props.e.id), speedUnitOf(props.S))}
        </span>
        <Show when={props.e.note}>
          <span class="small dim" style={{ 'margin-top': '2px' }}>
            {props.e.note}
          </span>
        </Show>
      </button>
      <Show when={noEquip()}>
        <span
          class="tag"
          style={{ color: 'var(--orange-ink)', 'border-color': 'var(--orange)' }}
          title={`Needs ${ex().eq}, which isn’t in your active profile`}
        >
          <Icon name="warning" />
        </span>
      </Show>
      {/* One rail (P4): the superset link beside the two move buttons, each a finger-sized
              target (index.css .re-rail). The first exercise has nothing above to link to, so its
              link cell stays empty and the arrows keep their place down the list. */}
      <div class="re-rail">
        <Show when={props.i > 0} fallback={<span class="re-link" aria-hidden="true" />}>
          <button
            class={'iconbtn re-link' + (linkedPrev() ? ' on-ss' : '')}
            title="Superset with exercise above"
            aria-label={nameIn(rowName(), 'Superset with exercise above')}
            aria-pressed={linkedPrev() ? 'true' : 'false'}
            onClick={() => props.edits.toggleLink(props.i)}
          >
            <Icon name="link" />
          </button>
        </Show>
        <button
          class="iconbtn re-up"
          aria-label={`Move ${said(rowName())} up`}
          title={leavesUp() ? 'Move out of the superset' : 'Move up'}
          disabled={!moveRoutineEntry(props.r.ex, props.i, -1)}
          onClick={() => props.edits.move(props.i, -1)}
        >
          <Icon name="chevronUp" />
        </button>
        <button
          class="iconbtn re-down"
          aria-label={`Move ${said(rowName())} down`}
          title={leavesDown() ? 'Move out of the superset' : 'Move down'}
          disabled={!moveRoutineEntry(props.r.ex, props.i, 1)}
          onClick={() => props.edits.move(props.i, 1)}
        >
          <Icon name="chevronDown" />
        </button>
      </div>
    </div>
  )
  return (
    <div
      data-routine-row
      data-ex-index={props.i}
      data-tour={props.i === 0 ? 'routine-ex' : undefined}
      class={'routine-drag-row' + (isDragging() ? ' is-dragging' : '')}
      style={isDragging() && props.drag ? { transform: `translate3d(0, ${props.drag.deltaY}px, 0)` } : undefined}
    >
      <Show when={props.unitFirst}>
        <SupersetLabel ex={props.r.ex} unit={props.unit} onEdit={() => props.edits.editSuperset(props.i)} />
      </Show>
      {/* Swipe (v1.3.11, Settings → Swipe actions): toward the start takes the exercise out,
            with an Undo; nothing on the other side. The long press still picks the row up to
            reorder it (a press that has lifted keeps the swipe out), and the row's sheet keeps
            Remove for a keyboard. Rows are drawn per place, so the row shuts when the count changes. */}
      <Show when={props.swipe} fallback={item()}>
        <SwipeRow
          class="swrow-item"
          deleteLabel="Remove"
          deleteName={`Remove ${said(rowName())}`}
          deleteIcon="minus"
          closeKey={props.r.ex.length}
          canSwipe={() => !props.lifted()}
          onDelete={removeHere}
        >
          {item()}
        </SwipeRow>
      </Show>
    </div>
  )
}
