/* ============================ exercise picker (Solid) ============================ */
// migration-plan.md B6 (was ExercisePicker.tsx). The state and the lists are picker/create-picker.ts;
// the rows are kept across keystrokes by a keyed <For>.
import { createSignal, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exerciseNameText } from '../../lib/format.ts'
import type { Exercise } from '../../lib/domain-types.ts'
import { openSheet } from '../../shell/open-sheet.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.tsx'
import Button from '../Button.tsx'
import MuscleExplorer from '../MuscleExplorer.tsx'
import GymHiddenLine from '../GymHiddenLine.tsx'
import { createAutoMore } from '../../primitives/create-auto-more.ts'
import { customExSheet } from './CustomExSheet.tsx'
import { createPicker } from './picker/create-picker.ts'
import type { RowKit } from './picker/PickRow.tsx'
import PickRow from './picker/PickRow.tsx'
import PickerTop from './picker/PickerTop.tsx'
import PickerChips from './picker/PickerChips.tsx'
import PickerLeads from './picker/PickerLeads.tsx'

/** Gets the picked exercise; `quick` is the row's own + (commit with the defaults). */
export type PickExercise = (ex: Exercise, quick?: boolean) => void
export interface ExercisePickerOptions {
  /** What the pick is for when it is not an add ("Replace exercise"). */
  title?: string
  /** The exercise a swap or replace is away from. */
  like?: string | null
  actionIcon?: string
  /** The slot's planned substitutes, listed first. */
  backups?: readonly string[] | null
  askCoach?: (() => void) | null
}

function Header(props: { title: string; byMuscle: boolean; onToggle: () => void }) {
  return (
    <div class="row between" style={{ 'margin-bottom': '10px' }}>
      <h3>{props.title}</h3>
      <Show
        when={props.byMuscle}
        fallback={
          <Button size="sm" variant="tinted" icon="figureStrength" onClick={() => props.onToggle()}>
            By muscle
          </Button>
        }
      >
        <Button size="sm" variant="ghost" onClick={() => props.onToggle()}>
          All
        </Button>
      </Show>
    </div>
  )
}

/** Show more, which also loads the next page by itself as it comes near the screen. */
function MoreButton(props: { onMore: () => void }) {
  const ref = createAutoMore(() => props.onMore())
  return (
    <>
      <div style={{ height: '8px' }} />
      <Button ref={ref} onClick={() => props.onMore()}>
        Show more
      </Button>
    </>
  )
}

function ExercisePicker(props: { onPick: PickExercise; opts: ExercisePickerOptions; close: () => void }) {
  const o = props.opts
  const p = createPicker({ like: o.like, backups: o.backups })
  const isSwap = !!o.like || o.title === 'Swap exercise' || o.title === 'Replace exercise'
  const kit: RowKit = {
    p,
    onPick: (ex, quick) => props.onPick(ex, quick),
    quickIcon: o.actionIcon || (isSwap ? 'swap' : 'plus'),
    quickLabel: (e) =>
      isSwap ? `${o.title || 'Swap exercise'}: ${exerciseNameText(e)}` : `Add “${exerciseNameText(e)}”`,
  }
  const [byMuscle, setByMuscle] = createSignal(false)
  const cards = useStore.select((s) => s.S.exerciseView === 'cards')
  const allShown = () => p.remaining().length <= p.shown()
  return (
    <>
      <Header title={o.title || 'Add exercise'} byMuscle={byMuscle()} onToggle={() => setByMuscle((v) => !v)} />
      <Show when={!byMuscle()} fallback={<MuscleExplorer onPick={(ex) => props.onPick(ex)} pickIcon={kit.quickIcon} />}>
        <PickerTop p={p} />
        <PickerChips p={p} />
        <PickerLeads kit={kit} cards={cards()} askCoach={o.askCoach} close={props.close} />
        <div class={['list', { 'ex-grid': cards() }]}>
          <Show when={!p.special()}>
            <div class="item ex-new" {...tappable(() => customExSheet(null, (ex) => props.onPick(ex), p.q().trim()))}>
              <div class="thumb thumb-x">
                <Icon name="plusCircle" />
              </div>
              <div class="grow">
                <div class="tt">Create your own exercise</div>
                <div class="ss">name + body part, and a photo or video if you like</div>
              </div>
              <Icon name="plus" class="chev" />
            </div>
          </Show>
          <For each={p.page()}>{(e) => <PickRow ex={e} kit={kit} />}</For>
          <Show when={p.list().length === 0}>
            <Show when={!p.special()}>
              <div class="empty">No matches. Try another search or equipment profile.</div>
            </Show>
            <Show when={p.bp() === '★'}>
              <div class="empty">Nothing picked yet. Add some exercises and they’ll show up here.</div>
            </Show>
            <Show when={p.bp() === '☆'}>
              <div class="empty">No favourites yet. Tap the star on an exercise to add one.</div>
            </Show>
          </Show>
          <Show when={allShown()}>
            <GymHiddenLine count={p.gymHidden()} profile={p.profile()} onShowAll={() => p.showAllEquipment()} />
          </Show>
          <Show when={p.similar().length > 0}>
            <h4 class="sec similar-label">
              {p.list().length ? 'Similar exercises' : 'No exact match. These come close:'}
            </h4>
          </Show>
          <For each={p.similar()}>{(e) => <PickRow ex={e} kit={kit} />}</For>
        </div>
        <Show when={!allShown()}>
          <MoreButton onMore={() => p.more()} />
        </Show>
      </Show>
    </>
  )
}

// `title` names what the pick is for when it is not an add — the routine editor's Replace (#110).
// `like` is the exercise a swap or a replace is away from: the picker then opens on the ones that
// train the same muscle, same equipment first (#473), with suggested substitutes on top and a gym
// choice that filters only this list (#674).
// `backups`: the slot's planned substitutes (lib/routine-backups.ts), listed first in a swap.
export const exercisePicker = (onPick: PickExercise, opts: ExercisePickerOptions = {}) =>
  openSheet((close) => <ExercisePicker onPick={onPick} opts={opts} close={close} />)
