/** @jsxImportSource @solidjs/web */
/* ---------- the preview (#976) ---------- */
// What the session will put on screen, built the way Start builds it (lib/session-merge.ts), so
// the weights shown are the ones you will get: each exercise with its work sets, and the warm-ups
// counted. Nothing is started or stored until Start. (migration-plan.md, B8; was part of StartSheets.tsx.)
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { exCount } from '../../lib/format.ts'
import { setLabel } from '../../lib/history.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import { buildCombinedEntries, deriveSessionName } from '../../lib/session-merge.ts'
import { exOr } from '../../lib/exercises.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import type { SpeedUnit, WorkoutEntry } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Button from '../Button.solid.tsx'
import { MiniBodyMap } from '../sheets/shared/react-sheet-parts.ts'
import { startFlow } from './start-flow.ts'
import { startPickerSheet } from './StartPicker.solid.tsx'

function setsLine(entry: WorkoutEntry, speedUnit: SpeedUnit) {
  const sets = entry.sets || []
  const work = sets.filter((s) => !isWarmupRow(s))
  const warm = sets.length - work.length
  const labels = work.map((s) => setLabel(entry.id, s, entry.target, speedUnit))
  const same = labels.length > 0 && labels.every((l) => l === labels[0])
  const body = !labels.length
    ? ''
    : same
      ? `${labels.length === 1 ? `${labels.length} set` : `${labels.length} sets`} · ${labels[0]}`
      : labels.join(', ')
  return [body, warm ? `warm-ups: ${String(warm)}` : ''].filter(Boolean).join(' · ')
}

function Preview(props: { ids: readonly string[]; close: () => void }) {
  const st = useStore.select((s) => s.S)
  const body = useStore.select((s) => s.S.body)
  const built = createMemo(() => buildCombinedEntries(st(), props.ids))
  const name = createMemo(() =>
    built().routines.length ? deriveSessionName(built().routines.map((r) => r.name)) : 'Freestyle',
  )
  const speedUnit = createMemo(() => speedUnitOf(st()))
  const start = () => {
    const ids = built().routineIds
    props.close()
    startFlow(ids)
  }
  const other = () => {
    props.close()
    startPickerSheet()
  }
  return (
    <>
      <div class="row between" style={{ gap: '12px', 'margin-bottom': '4px' }}>
        <div style={{ 'min-width': '0' }}>
          <h3 style={{ 'margin-bottom': '2px' }}>{name()}</h3>
          <div class="muted small">{exCount(built().entries.length)}</div>
        </div>
        <ReactIsland component={MiniBodyMap} props={{ routines: built().routines, body: body() }} />
      </div>
      <Show
        when={built().entries.length}
        fallback={
          <div class="muted small" style={{ margin: '12px 0 16px' }}>
            No exercises in it yet. You can add them once it runs.
          </div>
        }
      >
        <ol class="list preview-list" style={{ margin: '12px 0 16px' }} aria-label="In this workout">
          <For each={built().entries}>
            {(e) => {
              const ex = exOr(e.id)
              return (
                <li class="lrow">
                  <span class="lrow-m">
                    <span class={'lrow-t ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</span>
                    <span class="lrow-s">{setsLine(e, speedUnit()) || 'Pick sets as you go'}</span>
                  </span>
                </li>
              )
            }}
          </For>
        </ol>
      </Show>
      <Button variant="primary" icon="play" onClick={start}>
        {`Start ${name()}`}
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" icon="swap" onClick={other}>
        Choose a different workout
      </Button>
    </>
  )
}

export const previewSheet = (ids?: string | readonly string[] | null) =>
  openSolidSheet((close) => <Preview ids={typeof ids === 'string' ? (ids ? [ids] : []) : (ids ?? [])} close={close} />)
