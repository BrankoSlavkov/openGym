/** @jsxImportSource @solidjs/web */
// The sheet that sets each muscle's weekly range of sets (migration-plan.md, D5a; was in
// WeeklySets.tsx). A range set here is the profile's own; back to the defaults clears them all.
import { For, Show } from 'solid-js'
import { targetOf, withTarget, TARGET_MUSCLES, TARGET_MAX } from '../../lib/muscle-targets.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { useStore } from '../../store/useStore.ts'
import { muscleName } from '../body-map-core.ts'
import Button from '../Button.solid.tsx'
import Stepper from '../Stepper.solid.tsx'
import { componentStyles, styles } from '../WeeklySets.styles.ts'

type Targets = { muscleTargets?: Record<string, [number, number]> }

function TargetsEditor() {
  const S = useStore.select((s) => s.S)
  const set = (slug: string, range: [number, number]) =>
    useStore.getState().update((s: Targets) => {
      const next = withTarget(s.muscleTargets, slug, range)
      if (Object.keys(next).length) s.muscleTargets = next
      else delete s.muscleTargets
    })
  const own = () => Object.keys(S().muscleTargets ?? {}).length > 0
  return (
    <>
      <h3>Weekly sets per muscle</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Starting points from hypertrophy research: below the low end is room for more, past the high end extra sets stop
        paying. Tweak them to fit you.
      </div>
      <For each={TARGET_MUSCLES}>
        {(slug) => {
          const lo = () => targetOf(S(), slug)?.[0] ?? 0
          const hi = () => targetOf(S(), slug)?.[1] ?? 0
          return (
            <Show when={targetOf(S(), slug)}>
              <div class="wsets-edit">
                <div {...sx('wsets-edit-n', styles.wsetsEditN)}>{muscleName(slug)}</div>
                <div {...sx('wsets-edit-r', componentStyles.wsetsEditR)}>
                  <Stepper
                    ariaLabel={`${muscleName(slug)}: low end`}
                    value={lo()}
                    step={1}
                    min={0}
                    max={TARGET_MAX}
                    decimal={false}
                    onChange={(v) => set(slug, [v, Math.max(v, hi())])}
                  />
                  <span class="dim" aria-hidden="true">
                    –
                  </span>
                  <Stepper
                    ariaLabel={`${muscleName(slug)}: high end`}
                    value={hi()}
                    step={1}
                    min={0}
                    max={TARGET_MAX}
                    decimal={false}
                    onChange={(v) => set(slug, [Math.min(lo(), v), v])}
                  />
                </div>
              </div>
            </Show>
          )
        }}
      </For>
      <Show when={own()}>
        <div style={{ height: '12px' }} />
        <Button
          variant="ghost"
          icon="reset"
          onClick={() =>
            useStore.getState().update((s: Targets) => {
              delete s.muscleTargets
            })
          }
        >
          Back to the defaults
        </Button>
      </Show>
    </>
  )
}

export const muscleTargetsSheet = () => openSolidSheet(() => <TargetsEditor />)
