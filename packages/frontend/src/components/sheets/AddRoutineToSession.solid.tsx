/** @jsxImportSource @solidjs/web */
/* ============================ add a routine mid-session ============================ */
// The workout header ⋮ → Add routine. Single-pick: a routine already in the session, or one
// with no exercises, is shown disabled and tagged. Picking one appends its entries (each
// stamped with its `rid`), extends `s.active.routineIds`, and re-derives the session name.
// `s.active.cur` is left where it is: the appended block is reached by scrolling / Next.
// (migration-plan.md, B1; was AddRoutineToSession.tsx.)
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exCount } from '../../lib/format.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import { buildSessionEntries } from '../../lib/session-start.ts'
import { joinSessionNoProg } from '../../lib/session-noprog.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { sessionHistory } from '../../lib/backfill.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import { S, toast, update } from './shared/store.ts'

function add(r: Routine, close: () => void) {
  const entries = buildSessionEntries(sessionHistory(S()), r).map((e) => ({ ...e, rid: r.id }))
  update((s) => {
    const a = s.active
    if (!a) return
    // A session kept out of progression as a whole (the header ⋮) keeps the routine's
    // exercises out too, the same as an exercise added on its own.
    a.entries.push(...entries.map((e) => joinSessionNoProg(a, e)))
    const ids = [...[a.routineIds || []].flat(), r.id]
    a.routineIds = ids
    if (!a.customName) {
      a.name =
        deriveSessionName(ids.map((id) => s.routines.find((x) => x.id === id)?.name).filter((n): n is string => !!n)) ??
        undefined
    }
  })
  close()
  toast(`${r.name} added (${exCount(r.ex.length)})`)
}

function RoutineRow(props: { r: Routine; inSession: boolean; close: () => void }) {
  const empty = () => !(props.r.ex || []).length
  const disabled = () => props.inSession || empty()
  return (
    <div
      class={['item', { disabled: disabled() }]}
      aria-disabled={disabled() ? 'true' : undefined}
      {...tappable(disabled() ? null : () => add(props.r, props.close))}
    >
      <span class="lrow-i">
        <Icon name={glyphOf(props.r.emoji)} />
      </span>
      <div class="grow">
        <div class="tt">{props.r.name}</div>
        <div class="ss">{exCount(props.r.ex.length)}</div>
      </div>
      <Show
        when={props.inSession}
        fallback={
          <Show when={empty()} fallback={<Icon name="chevronRight" class="chev" />}>
            <span class="tag">no exercises</span>
          </Show>
        }
      >
        <span class="tag">already added</span>
      </Show>
    </div>
  )
}

function AddRoutineToSession(props: { close: () => void }) {
  const active = useStore.select((s) => s.S.active)
  const routines = useStore.select((s) => s.S.routines)
  const inSession = createMemo(() => new Set([active()?.routineIds || []].flat()))
  return (
    <Show when={active()}>
      <h3>Add routine</h3>
      <div class="list">
        <For each={routines()}>{(r) => <RoutineRow r={r} inSession={inSession().has(r.id)} close={props.close} />}</For>
      </div>
    </Show>
  )
}

export function addRoutineToSessionSheet() {
  if (!S().active) return
  openSolidSheet((close) => <AddRoutineToSession close={close} />)
}
