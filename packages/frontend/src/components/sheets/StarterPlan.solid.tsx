/** @jsxImportSource @solidjs/web */
/* ============================ starter plan ============================ */
// The starter plan chooser: a plan per row, the gym ones first, the four for away from the gym under
// their own heading, and the equipment profile to fit it to. Asks first only when a weekday the plan
// wants already holds a routine. (migration-plan.md, B8; was StarterPlan.tsx; the loader is in
// starter-plan-load.ts.)
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { activeProfile } from '../../lib/equipment.ts'
import { starterPlanDays, starterPlanOptions, AWAY_PLANS } from '../../lib/starter.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { tappable } from '../../solid/tappable.ts'
import Icon from '../Icon.solid.tsx'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { dayList, loadStarterPlan, PLAN_COPY } from './starter-plan-load.ts'

const planIcon = (away: boolean, id: string) =>
  away ? (id === 'hotel' ? 'bed' : id === 'dumbbells' ? 'dumbbell' : 'house') : 'clipboard'

function StarterPlanChooser(props: { close: () => void }) {
  const profiles = useStore.select((s) => s.S.equipProfiles || [])
  // Fitting starts on for the profile you already filter by; '' leaves the plan as written.
  const [fitId, setFitId] = createSignal(untrack(() => activeProfile(useStore.getState().S)?.id || ''))
  const fit = createMemo(() => profiles().find((p) => p.id === fitId()) || null)
  const groups = [
    { away: false, list: starterPlanOptions().filter((o) => !AWAY_PLANS.includes(o.id)) },
    { away: true, list: starterPlanOptions().filter((o) => AWAY_PLANS.includes(o.id)) },
  ]
  const choose = (id: string, name: string) => {
    const { week, routines } = useStore.getState().S
    const profile = fit()
    const days = starterPlanDays(id)
    props.close()
    // A confirmation is only worth showing when one of those days is actually occupied — by a
    // routine that still exists, not by a stale id the Plan already shows as "Rest".
    const taken = (day: number) => [week[day] || []].flat().some((id) => routines.some((r) => r.id === id))
    if (!days || !days.some(taken)) {
      loadStarterPlan(id, profile)
      return
    }
    confirmSheet({
      title: `Load ${name}?`,
      message: `The new plan goes on ${dayList(days)}. Your existing routines stay; only those days of the weekly plan change.`,
      confirmText: 'Load plan',
      onConfirm: () => loadStarterPlan(id, profile),
    })
  }
  return (
    <>
      <h3>Choose starter plan</h3>
      <Show
        when={profiles().length > 0}
        fallback={
          <div class="small dim" style={{ margin: '0 0 10px' }}>
            Add an equipment profile in Settings to fit a plan to what you own.
          </div>
        }
      >
        <div class="chips" style={{ margin: '0 0 10px' }}>
          <div class="small dim" style={{ width: '100%' }}>
            Fit to my equipment
          </div>
          <button class={['chip nocap', { on: !fit() }]} onClick={() => setFitId('')}>
            As written
          </button>
          <For each={profiles()}>
            {(p) => (
              <button class={['chip nocap', { on: fit()?.id === p.id }]} onClick={() => setFitId(p.id)}>
                {p.name}
              </button>
            )}
          </For>
        </div>
      </Show>
      <For each={groups}>
        {(g) => (
          <>
            <Show when={g.away}>
              <h4 class="sec" style={{ 'margin-top': '16px' }}>
                Away from the gym
              </h4>
            </Show>
            <div class="list">
              <For each={g.list}>
                {(o) => {
                  const { name, about } = PLAN_COPY[o.id] ?? { name: o.id, about: '' }
                  return (
                    <div class="item" data-plan={o.id} {...tappable(() => choose(o.id, name))}>
                      <span class="lrow-i" style={{ background: 'var(--surface-3)' }}>
                        <Icon name={planIcon(g.away, o.id)} />
                      </span>
                      <div class="grow">
                        <div class="tt">{name}</div>
                        <div class="ss">
                          {`${o.days} days per week`} · {about}
                        </div>
                      </div>
                      <Icon name="chevronRight" class="chev" />
                    </div>
                  )
                }}
              </For>
            </div>
          </>
        )}
      </For>
    </>
  )
}

export const starterPlanSheet = () => openSolidSheet((close) => <StarterPlanChooser close={close} />)
