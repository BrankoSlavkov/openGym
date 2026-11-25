import * as stylex from '@stylexjs/stylex'
import { styles } from '../RoutineEdit.styles.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { exOr } from '../../lib/exercises.ts'
import { exAvailable } from '../../lib/equipment.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn, said } from '../../lib/a11y-name.ts'
import { moveRoutineEntry, cleanupSg, exLine } from '../../lib/history.ts'
import { Thumb } from '../../components/Media.tsx'
import { exConfigSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import SwipeRow from '../../components/SwipeRow.tsx'
import { speedUnitOf } from '../../lib/speed.ts'
import { viewTarget, exUnitOf } from '../../lib/ex-unit.ts'
import type { Routine, RoutineSlot } from '../../lib/domain-types.ts'
import type { DragView } from './reorder.ts'
import type { EditSlots } from './pick-exercise.ts'
import { removeRoutineExercise } from './remove-exercise.ts'
import SupersetLabel from './SupersetLabel.tsx'

interface RoutineExerciseRowProps {
  r: Routine
  e: RoutineSlot
  i: number
  id: string
  S: ProfileState
  /** Whether an equipment profile is active, so a missing piece gets its warning. */
  profile: boolean
  inSS: Set<number>
  ssPos: Map<number, string>
  /** The first row of a group, which carries the group's label. */
  unitFirst: boolean
  unit: number[] | undefined
  drag: DragView | null
  swipe: boolean
  lifted: () => boolean
  edit: EditSlots
  replace: (i: number) => void
  toggleLink: (i: number) => void
  move: (i: number, dir: number) => void
  editSuperset: (i: number) => void
}
// One exercise in the routine's list: its sheet, the superset link, the Move buttons, the swipe.
export default function RoutineExerciseRow({
  r,
  e,
  i,
  id,
  S,
  profile,
  inSS,
  ssPos,
  unitFirst,
  unit,
  drag,
  swipe,
  lifted,
  edit,
  replace,
  toggleLink,
  move,
  editSuperset,
}: RoutineExerciseRowProps) {
  // An unresolvable id is shown rather than skipped — hiding it left an entry you
  // could neither see nor delete, but that still turned up in the workout.
  const ex = exOr(e.id)
  const noEquip = profile && !exAvailable(S, ex)
  const linkedPrev = i > 0 && e.sg && r.ex[i - 1]?.sg === e.sg
  // At a superset's edge an arrow takes the exercise out of it rather than past a neighbour.
  const leavesUp = inSS.has(i) && !linkedPrev
  const leavesDown = inSS.has(i) && r.ex[i + 1]?.sg !== e.sg
  const isDragging = !!drag && i >= (drag.first ?? Infinity) && i <= (drag.last ?? -Infinity)
  const removeHere = () => removeRoutineExercise(id, i)
  // What the row's buttons are called (P4): the exercise, with its place in the routine when
  // the same exercise is in it twice, so no two rows share a "Move up".
  const rowName =
    r.ex.filter((x) => x.id === e.id).length > 1 ? `${i + 1}. ${exerciseNameText(ex)}` : exerciseNameText(ex)
  // A tap anywhere on the row opens the exercise's sheet; its Remove is the keyboard's way
  // to take it out. The row itself is no button (it holds the link and Move buttons, which a
  // screen reader would lose inside one): the name is, a real <button> stretched over the row
  // (.tap-main, card dismiss pass), with the rail's buttons above it, so pressing Move up
  // neither opens the sheet nor fills the row. The long press treats it as the row
  // (data-row-open, useRoutineReorder).
  const openEx = () =>
    exConfigSheet(
      ex,
      e,
      (cfg: Partial<RoutineSlot>) =>
        edit((x) => {
          const cur = x[i]
          if (!cur) return
          x[i] = {
            id: cur.id,
            sg: cur.sg,
            ...(cur.sg
              ? {
                  sgName: cur.sgName,
                  sgRest: cur.sgRest,
                  ...(cur.sgCircuit ? { sgCircuit: cur.sgCircuit } : {}),
                }
              : {}),
            ...cfg,
          }
          cleanupSg(x)
        }),
      removeHere,
      r,
      null,
      () => replace(i),
      undefined,
      { backups: true },
    )
  const item = (
    <div className={'item tap-host' + (inSS.has(i) ? ' in-ss' : '')}>
      {/* Shown on pointer devices only (index.css .routine-grip); the Move buttons and the
              long press stay the way in for a keyboard and a finger. */}
      <span className="routine-grip" data-drag-handle aria-hidden="true" title="Reorder exercises">
        <Icon name="grip" />
      </span>
      {ssPos.has(i) && (
        <span
          className={'ss-pos ' + stylex.props(styles.ssPos).className}
          aria-label={`Superset position ${ssPos.get(i)}`}
        >
          {ssPos.get(i)}
        </span>
      )}
      <Thumb ex={ex} />
      <button type="button" className="grow item-open tap-main" data-row-open aria-haspopup="dialog" onClick={openEx}>
        <span className={`tt ${exerciseNameClass(ex)}`}>{exerciseNameFor(ex)}</span>
        <span className="ss">{exLine(viewTarget(S, e.id, e), exUnitOf(S, e.id), speedUnitOf(S))}</span>
        {e.note && (
          <span className="small dim" style={{ marginTop: 2 }}>
            {e.note}
          </span>
        )}
      </button>
      {noEquip && (
        <span
          className="tag"
          style={{ color: 'var(--orange-ink)', borderColor: 'var(--orange)' }}
          title={`Needs ${ex.eq}, which isn’t in your active profile`}
        >
          <Icon name="warning" />
        </span>
      )}
      {/* One rail (P4): the superset link beside the two move buttons, each a finger-sized
              target (index.css .re-rail). The first exercise has nothing above to link to, so its
              link cell stays empty and the arrows keep their place down the list. */}
      <div className="re-rail">
        {i > 0 ? (
          <button
            className={'iconbtn re-link' + (linkedPrev ? ' on-ss' : '')}
            title="Superset with exercise above"
            aria-label={nameIn(rowName, 'Superset with exercise above')}
            aria-pressed={!!linkedPrev}
            onClick={() => toggleLink(i)}
          >
            <Icon name="link" />
          </button>
        ) : (
          <span className="re-link" aria-hidden="true" />
        )}
        <button
          className="iconbtn re-up"
          aria-label={`Move ${said(rowName)} up`}
          title={leavesUp ? 'Move out of the superset' : 'Move up'}
          disabled={!moveRoutineEntry(r.ex, i, -1)}
          onClick={() => move(i, -1)}
        >
          <Icon name="chevronUp" />
        </button>
        <button
          className="iconbtn re-down"
          aria-label={`Move ${said(rowName)} down`}
          title={leavesDown ? 'Move out of the superset' : 'Move down'}
          disabled={!moveRoutineEntry(r.ex, i, 1)}
          onClick={() => move(i, 1)}
        >
          <Icon name="chevronDown" />
        </button>
      </div>
    </div>
  )
  return (
    <div
      key={i}
      data-routine-row
      data-ex-index={i}
      data-tour={i === 0 ? 'routine-ex' : undefined}
      className={'routine-drag-row' + (isDragging ? ' is-dragging' : '')}
      style={isDragging && drag ? { transform: `translate3d(0, ${drag.deltaY}px, 0)` } : undefined}
    >
      {unitFirst && <SupersetLabel ex={r.ex} unit={unit} onEdit={() => editSuperset(i)} />}
      {/* Swipe (v1.3.11, Settings → Swipe actions): toward the start takes the exercise out,
            with an Undo; nothing on the other side. The long press still picks the row up to
            reorder it (a press that has lifted keeps the swipe out), and the row's sheet keeps
            Remove for a keyboard. Rows are keyed by index, so the row shuts when the count changes. */}
      {swipe ? (
        <SwipeRow
          className="swrow-item"
          deleteLabel="Remove"
          deleteName={`Remove ${said(rowName)}`}
          deleteIcon="minus"
          closeKey={r.ex.length}
          canSwipe={() => !lifted()}
          onDelete={removeHere}
        >
          {item}
        </SwipeRow>
      ) : (
        item
      )}
    </div>
  )
}
