/** @jsxImportSource @solidjs/web */
// A programme's own screen (#159), in Solid (migration-plan.md, C7b; was ProgrammeEdit in
// Programmes.tsx): its name, goal, length, schedule and weeks, and Start, Share and Delete. Every
// write goes through lib/programmes.ts, as before.
import { createMemo, For, Show, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { nav } from '../lib/nav.ts'
import {
  programmeById,
  programmeStatus,
  saveProgramme,
  deleteProgramme,
  resizeWeeks,
  currentSchedule,
  startProgramme,
  MAX_WEEKS,
} from '../lib/programmes.ts'
import type { Programme } from '../lib/domain-types.ts'
import Icon from '../components/Icon.solid.tsx'
import { Button, Row, Section, Stepper } from '../components/ui.solid.ts'
import { confirmSheet } from '../components/sheets/ConfirmSheet.solid.tsx'
import { exportProgrammeFile } from '../components/sheets/plan-file.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import RunningCard from './programmes/RunningCard.solid.tsx'
import ProgrammeGoal from './programmes/ProgrammeGoal.solid.tsx'
import { weekSheet } from './programmes/WeekSheet.solid.tsx'
import { scheduleSummary, weekSummary } from './programmes/programme-text.ts'

function confirmStart(p: Programme) {
  confirmSheet({
    title: `Start “${p.name || 'Programme'}”?`,
    message: 'Its schedule takes over your plan until you end it. Then your plan comes back as it was.',
    confirmText: 'Start programme',
    onConfirm: () => {
      useStore.getState().update((s) => {
        startProgramme(s, p.id)
      })
      useUI.getState().toast('Week 1 starts now. Have fun!')
    },
  })
}

const Back = () => (
  <button class="iconbtn" data-back="/plan/programmes" onClick={() => nav('/plan/programmes')} aria-label="Programmes">
    <Icon name="chevronLeft" />
  </button>
)

function Editor(props: { id: string }) {
  const S = useStore.select((s) => s.S)
  // Drawn only while the programme exists (ProgrammeEdit below); the last one seen covers the moment
  // a delete lands before this is taken down.
  let last: Programme | undefined
  const p = createMemo(() => (last = programmeById(S(), props.id) ?? last) as Programme)
  const st = createMemo(() => programmeStatus(S()))
  const running = createMemo(() => st()?.programme.id === props.id)
  const summary = createMemo(() => scheduleSummary(S(), p()))
  const edit = (fn: (cur: Programme) => Programme) =>
    useStore.getState().update((s) => {
      const cur = programmeById(s, props.id)
      if (cur) saveProgramme(s, fn(cur))
    })
  const remove = () => {
    const cur = p()
    confirmSheet({
      title: `Delete “${cur.name || 'Programme'}”?`,
      message: running() ? 'It is running: ending it brings your plan back. Its routines stay.' : 'Its routines stay.',
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        useStore.getState().update((s) => {
          deleteProgramme(s, props.id)
        })
        nav('/plan/programmes')
      },
    })
  }
  return (
    <div class="narrow">
      <div class="hdr">
        <Back />
        <div style={{ flex: '1', margin: '0 12px', 'min-width': '0' }}>
          {/* The name as it was when the screen opened (React's defaultValue): typing is not re-set. */}
          <input
            class="input"
            value={untrack(() => p().name)}
            aria-label="Name"
            style={{
              'font-weight': '600',
              'font-size': 'var(--fs-title3)',
              'letter-spacing': '-.021em',
              width: '100%',
            }}
            onInput={(e) => {
              const v = e.currentTarget.value.trim()
              edit((cur) => ({ ...cur, name: v || 'Programme' }))
            }}
          />
        </div>
      </div>
      <Show when={running()}>
        <RunningCard />
      </Show>
      <ProgrammeGoal goal={p().goal || ''} onSave={(goal: string) => edit((cur) => ({ ...cur, goal }))} />
      <div class="sect-b" style={{ 'margin-bottom': '16px' }}>
        <div class="lrow prog-weeks">
          <span class="lrow-m">
            <span class="lrow-t">Weeks</span>
          </span>
          <Stepper
            value={p().weeks.length}
            min={1}
            max={MAX_WEEKS}
            decimal={false}
            ariaLabel="Weeks"
            onChange={(n: number) => edit((cur) => ({ ...cur, weeks: resizeWeeks(cur.weeks, n) }))}
          />
        </div>
        <Row
          icon={p().sequence ? 'swap' : 'calendar'}
          title={p().sequence ? 'Rotation' : 'Schedule'}
          subtitle={
            summary() || 'No schedule yet. Put routines on your week or in a loop in Plan, then take it over here.'
          }
        />
        <Row
          icon="download"
          title="Use my current plan"
          subtitle="The schedule in your plan right now becomes this programme’s."
          onClick={() =>
            edit((cur) => {
              const { days: _days, sequence: _sequence, ...rest } = cur
              return { ...rest, ...currentSchedule(useStore.getState().S) }
            })
          }
        />
      </div>
      <Section title="Weeks" footer="The week is the calendar week: week 1 is the one you start in. A pause holds it.">
        <For each={p().weeks} keyed={false}>
          {(w, i) => (
            <Row
              title={`Week ${i + 1}`}
              subtitle={weekSummary(w(), S())}
              accessory="chevron"
              icon={w().deload ? 'chartLineSlash' : 'chartLine'}
              iconTint={w().deload ? 'var(--orange)' : undefined}
              class={running() && st() && st()?.week === i + 1 && !st()?.done ? 'prog-now' : ''}
              onClick={() => weekSheet(props.id, i)}
            />
          )}
        </For>
      </Section>
      <div class="prog-actions col">
        <Show when={!running()}>
          <Button variant="primary" icon="play" disabled={!summary()} onClick={() => confirmStart(p())}>
            Start programme
          </Button>
        </Show>
        <Button variant="tinted" icon="share" onClick={() => exportProgrammeFile(props.id)}>
          Share programme
        </Button>
        <Button variant="danger" icon="trash" onClick={remove}>
          Delete programme
        </Button>
      </div>
    </div>
  )
}

export default function ProgrammeEdit(props: Partial<ScreenProps>) {
  const S = useStore.select((s) => s.S)
  const id = () => props.params?.id ?? ''
  const exists = createMemo(() => !!programmeById(S(), id()))
  return (
    <Show
      when={exists()}
      fallback={
        <div class="narrow">
          <div class="hdr">
            <Back />
          </div>
          <div class="empty">This programme is gone.</div>
        </div>
      }
    >
      {/* Afresh for another programme: the name field and the goal's draft are its own. */}
      <For each={[id()]}>{(pid) => <Editor id={pid} />}</For>
    </Show>
  )
}
