/** @jsxImportSource @solidjs/web */
// Plan, in Solid (migration-plan.md, C7a): the header with its menu, Schedule | Routines, and the
// programme strip. The two views live in ./plan/ (PlanSchedule, PlanRoutines); Undo for the
// removals is plan/plan-undo.ts, the plain reading of the loop plan/plan-model.ts.
import { createMemo, createSignal, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nav } from '../lib/nav.ts'
import { coachAvailable } from '../lib/coach.ts'
import { DEMO } from '../lib/demo.ts'
import { isOn } from '../lib/modules.ts'
import { programmeChip } from '../lib/programmes.ts'
import { scheduleModeOf } from '../lib/rotation.ts'
import { routineSources } from '../lib/session-routines.ts'
import { sx } from '../solid/sx.ts'
import Icon from '../components/Icon.solid.tsx'
import { Button, Segmented } from '../components/ui.solid.ts'
import { menuSheet } from '../components/sheets/MenuSheet.solid.tsx'
import { starterPlanSheet } from '../components/sheets/solid-sheets-lazy.ts'
import { planHasRoutines, exportPlanFile, importPlanFile } from '../components/sheets/plan-file.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import { componentStyles } from './Plan.styles.ts'
import { readView, saveView, type PlanView } from './plan/plan-model.ts'
import { printWholePlan, routineFromWorkoutSheet } from './plan/react-plan-parts.ts'
import PlanSchedule from './plan/PlanSchedule.solid.tsx'
import PlanRoutines from './plan/PlanRoutines.solid.tsx'

export default function Plan(_props: Partial<ScreenProps>) {
  const S = useStore.select((s) => s.S)
  const config = useStore.select((s) => s.config)
  const user = useStore.select((s) => s.user)
  let fileEl: HTMLInputElement | undefined
  const [view, setViewState] = createSignal<PlanView>(readView())
  const setView = (v: PlanView) => {
    setViewState(v)
    saveView(v)
  }

  /* The Coach's way in from Plan: its own button in the header (a banner over the week was too
     loud, the last entry of the share menu too hidden). Gated by the same predicate every other
     Coach surface uses, so an instance without the feature sees exactly the header it would have
     without it. */
  const showCoach = createMemo(() => isOn(S(), 'coach') && coachAvailable(config(), user(), { demo: DEMO }))

  // Share, print, import and starter plans: one menu behind the header button, so the
  // two views below are only about the plan itself.
  const openMenu = () => {
    const st = useStore.getState().S
    const has = planHasRoutines(st)
    menuSheet({
      title: 'Plan',
      subtitle: has ? null : 'Add an exercise to a routine first. An empty plan has nothing to share.',
      items: [
        {
          icon: 'share',
          label: 'Export plan file',
          sub: 'A small file a friend can import into their own openGym. Routines only, none of your workouts or weigh-ins.',
          disabled: !has,
          onClick: exportPlanFile,
        },
        { icon: 'note', label: 'Print / Save as PDF', disabled: !has, onClick: printWholePlan },
        { icon: 'download', label: 'Import a plan file', onClick: () => fileEl?.click() },
        { icon: 'clipboard', label: 'Load starter plan', onClick: starterPlanSheet },
        {
          icon: 'history',
          label: 'Routine from a past workout',
          disabled: !routineSources(st.workouts, 1).length,
          onClick: () => routineFromWorkoutSheet((id: string) => nav('/plan/r/' + id)),
        },
        {
          icon: 'calendar',
          label: 'Programmes',
          sub: 'Your routines as a block of weeks, with starter programmes to try.',
          onClick: () => nav('/plan/programmes'),
        },
      ],
    })
  }
  const pickFile = (ev: Event & { currentTarget: HTMLInputElement }) => {
    const f = ev.currentTarget.files?.[0]
    ev.currentTarget.value = ''
    importPlanFile(f)
  }

  const mode = createMemo(() => scheduleModeOf(S()))
  // A running programme wrote the schedule below (lib/programmes.js); the strip says whose it is.
  const progChip = createMemo(() => programmeChip(S()))
  const progName = () => {
    const st = S()
    return (st.programme && st.programmes?.[st.programme.id]?.name) || 'Programme'
  }

  return (
    <div class="narrow plan">
      <div class="hdr">
        <div>
          <h1>Plan</h1>
          <div class="sub">{mode() === 'rotation' ? 'Your routines in a loop' : 'Your weekly routine'}</div>
        </div>
        <div class="hdr-actions">
          <Show when={showCoach()}>
            <Button size="sm" variant="tinted" icon="sparkles" onClick={() => nav('/coach')}>
              Coach
            </Button>
          </Show>
          <button
            class="iconbtn"
            data-tour="plan-menu"
            onClick={openMenu}
            aria-label="Plan options"
            title="Plan options"
          >
            <Icon name="share" />
          </button>
        </div>
      </div>
      <input ref={(el) => (fileEl = el)} type="file" accept="application/json,.json" onChange={pickFile} hidden />
      <Segmented
        class="plan-views"
        tour="plan-views"
        value={view()}
        onChange={setView}
        options={[
          { value: 'schedule', label: 'Schedule' },
          { value: 'routines', label: 'Routines' },
        ]}
      />
      <Show when={progChip()}>
        <button type="button" {...sx('prog-strip', componentStyles.progStrip)} onClick={() => nav('/plan/programmes')}>
          <Icon name="calendar" />
          <span class="grow">{progName()}</span>
          <span class="tag acc">{progChip()}</span>
        </button>
      </Show>
      <Show when={view() === 'routines'} fallback={<PlanSchedule mode={mode()} />}>
        <PlanRoutines />
      </Show>
    </div>
  )
}
