/** @jsxImportSource @solidjs/web */
// One place in Plan's loop: a routine or a rest day, its state in the running round, and in Edit its
// minus and drag handle. The loop's swipe is remove-only (v1.3.11): a routine is in the loop once,
// so there is nothing to copy. The row the reorder measures is the swipe's outer element.
// migration-plan.md, C7a.
import { Show, type Element as SolidElement } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exCount, fmtDate } from '../../lib/format.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { said } from '../../lib/a11y-name.ts'
import { REST } from '../../lib/rotation.ts'
import type { QueueItem } from '../../lib/queue.ts'
import type { createListReorder } from '../../primitives/create-list-reorder.ts'
import { sx } from '../../solid/sx.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import SwipeRow from '../../components/SwipeRow.solid.tsx'
import { styles } from '../Plan.styles.ts'
import { loopItemAt, type LoopModel } from './plan-model.ts'
import { MiniBodyMap } from './react-plan-parts.ts'

const stateWord = (item: QueueItem) =>
  item.state === 'pinned' ? fmtDate(item.on, true) : { done: 'Done', next: 'Up next', later: 'Later' }[item.state]

export default function LoopRow(props: {
  id: string
  i: number
  twice: boolean
  m: LoopModel
  editing: boolean
  swipe: boolean
  reorder: ReturnType<typeof createListReorder>
  takeOut: (at: number) => void
}) {
  const body = useStore.select((s) => s.S.body)
  const routines = useStore.select((s) => s.S.routines)
  const rest = () => props.id === REST
  const r = () => (rest() ? null : routines().find((x) => x.id === props.id))
  const item = () => loopItemAt(props.m, props.i)
  const name = () => (rest() ? 'Rest day' : (r()?.name ?? props.id))
  // A loop may hold a routine or a rest day more than once: its place tells them apart (P4).
  const sayName = () => (props.twice ? `${props.i + 1}. ${name()}` : name())
  const sub = () => {
    const it = item()
    if (it) return stateWord(it)
    if (rest()) return 'A day off before the next one'
    const rt = r()
    return rt ? exCount(rt.ex.length) : ''
  }
  const row = (reorderRow: boolean): SolidElement => (
    <div
      data-reorder-row={reorderRow ? '' : undefined}
      style={reorderRow ? props.reorder.rowStyle(props.i) : undefined}
      class={'item rotation-row' + (item()?.state === 'done' ? ' is-done' : '') + (rest() ? ' is-rest' : '')}
    >
      <Show when={props.editing}>
        <button
          {...sx('plan-minus', styles.planMinus)}
          aria-label={`Remove ${said(sayName())}`}
          title="Remove"
          onClick={() => props.takeOut(props.i)}
        >
          <Icon name="minus" />
        </button>
      </Show>
      <span class={'plan-order' + (item()?.state === 'next' ? ' next' : '')}>
        <Show when={item()?.state === 'done'} fallback={props.i + 1}>
          <Icon name="check" />
        </Show>
      </span>
      <span class={'lrow-i' + (rest() ? ' rest' : '')}>
        <Icon name={rest() ? 'moon' : glyphOf(r()?.emoji)} />
      </span>
      <div class="grow" style={{ 'min-width': 0 }}>
        <div class="tt">{name()}</div>
        <div class="ss">{sub()}</div>
      </div>
      <Show when={!props.editing && r()}>
        {(rt) => <ReactIsland component={MiniBodyMap} props={{ routines: [rt()], body: body() }} />}
      </Show>
      <Show when={props.editing && props.m.seq.length > 1}>
        <button
          {...sx('plan-handle', styles.planHandle)}
          aria-label={`Move ${said(sayName())}`}
          title="Drag to reorder"
          {...props.reorder.handle(() => props.i)}
        >
          <Icon name="chevronsUpDown" />
        </button>
      </Show>
    </div>
  )
  return (
    <Show when={props.swipe} fallback={row(true)}>
      <SwipeRow
        data-reorder-row=""
        style={props.reorder.rowStyle(props.i)}
        class="swrow-item"
        deleteLabel="Remove"
        deleteName={`Remove ${said(sayName())}`}
        deleteIcon="minus"
        onDelete={() => props.takeOut(props.i)}
      >
        {row(false)}
      </SwipeRow>
    </Show>
  )
}
