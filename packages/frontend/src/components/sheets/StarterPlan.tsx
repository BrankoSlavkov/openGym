import { Fragment, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { activeProfile, profileEquipment } from '../../lib/equipment.ts'
import { profileMachines } from '../../lib/machine-kinds.ts'
import { DAYN } from '../../lib/format.ts'
import { buildStarterPlan, starterPlanDays, starterPlanOptions, AWAY_PLANS } from '../../lib/starter.ts'
import Icon from '../Icon.tsx'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import type { EquipProfile, Routine } from '../../lib/domain-types.ts'
import { confirmSheet } from './ConfirmSheet.tsx'
import { toast, ui, update } from './shared/store.ts'

/* ============================ starter plan ============================ */
// Plan names and blurbs.
const PLAN_COPY: Record<string, { name: string; about: string }> = {
  ppl: { name: 'Push / Pull / Legs', about: 'Push, pull and legs each get their own day.' },
  'upper-lower': { name: 'Upper / Lower', about: 'Upper body twice, lower body twice.' },
  'full-body': { name: 'Full Body', about: 'Three sessions, the whole body each time.' },
  '5x5': { name: '5×5', about: 'Five sets of five on the main barbell lifts.' },
  'home-bw': { name: 'No equipment', about: 'Your body and the floor. A table for rows, that’s it.' },
  dumbbells: { name: 'Dumbbells only', about: 'One pair of dumbbells, no bench needed.' },
  bands: { name: 'Resistance bands', about: 'A set of bands and a door to anchor them.' },
  hotel: { name: 'Hotel room', about: 'Twenty-five minutes between the bed and the desk chair.' },
}

// Adds the plan's routines (reusing one you already have under the same name) and puts them on
// its weekdays. Existing routines are never touched
// and only the weekdays the plan asks for are reassigned; an id with no plan behind it changes
// nothing at all. planId is deliberately required — a default invites `onClick={loadStarterPlan}`,
// which hands the click event in as the plan and silently loads nothing.
export function loadStarterPlan(planId: string, profile?: EquipProfile | null): boolean {
  const plan = buildStarterPlan(planId, profile ? profileEquipment(profile) : undefined, profileMachines(profile))
  if (!plan) return false
  update((st) => {
    // Loading the same plan again reuses the routines it added last time (same name, same
    // exercises) for the weekdays instead of a second Upper A, Lower A, ... under the same names.
    // A plan fitted to different equipment has other exercises, so it is added alongside.
    const idOf: Record<string, string> = {}
    const sameLift = (a: Routine, b: Routine) =>
      (a.ex || []).length === (b.ex || []).length && (a.ex || []).every((e, i) => e.id === b.ex?.[i]?.id)
    plan.routines.forEach((r) => {
      const have = st.routines.find((x) => x.name === r.name && sameLift(x, r))
      if (have) idOf[r.id] = have.id
      else {
        st.routines.push(r)
        idOf[r.id] = r.id
      }
    })
    plan.schedule.forEach(({ day, routineId }) => {
      const id = idOf[routineId]
      if (id) st.week[day] = [id]
    })
  })
  if (plan.fit)
    toast(
      `${PLAN_COPY[planId]?.name ?? planId} loaded, fitted to "${profile?.name}": ${plan.fit.swapped} swapped, ${plan.fit.dropped} dropped`,
    )
  else toast(`${PLAN_COPY[planId]?.name ?? planId} loaded`)
  return true
}

// Intl joins the days the way each language does it — "and" vs "und", "、" in Chinese.
const dayList = (days: readonly number[]) => new Intl.ListFormat('en-GB').format(days.map((d) => DAYN[d] ?? ''))

function StarterPlanChooser({ close }: { close: () => void }) {
  const week = useStore((s) => s.S.week)
  const routines = useStore((s) => s.S.routines)
  const profiles = useStore((s) => s.S.equipProfiles) || []
  // Fitting starts on for the profile you already filter by; '' leaves the plan as written.
  const [fitId, setFitId] = useState(() => activeProfile(useStore.getState().S)?.id || '')
  const fit = profiles.find((p) => p.id === fitId) || null
  const choose = (id: string, name: string) => {
    const days = starterPlanDays(id)
    close()
    // A confirmation is only worth showing when one of those days is actually occupied — by a
    // routine that still exists, not by a stale id the Plan already shows as "Rest".
    const taken = (day: number) => [week[day] || []].flat().some((id) => routines.some((r) => r.id === id))
    if (!days || !days.some(taken)) {
      loadStarterPlan(id, fit)
      return
    }
    confirmSheet({
      title: `Load ${name}?`,
      message: `The new plan goes on ${dayList(days)}. Your existing routines stay; only those days of the weekly plan change.`,
      confirmText: 'Load plan',
      onConfirm: () => loadStarterPlan(id, fit),
    })
  }
  return (
    <>
      <h3>Choose starter plan</h3>
      {profiles.length > 0 ? (
        <div className="chips" style={{ margin: '0 0 10px' }}>
          <div className="small dim" style={{ width: '100%' }}>
            Fit to my equipment
          </div>
          <button className={'chip nocap' + (!fit ? ' on' : '')} onClick={() => setFitId('')}>
            As written
          </button>
          {profiles.map((p) => (
            <button
              key={p.id}
              className={'chip nocap' + (fit?.id === p.id ? ' on' : '')}
              onClick={() => setFitId(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      ) : (
        <div className="small dim" style={{ margin: '0 0 10px' }}>
          Add an equipment profile in Settings to fit a plan to what you own.
        </div>
      )}
      {[
        starterPlanOptions().filter((o) => !AWAY_PLANS.includes(o.id)),
        starterPlanOptions().filter((o) => AWAY_PLANS.includes(o.id)),
      ].map((list, gi) => (
        <Fragment key={gi}>
          {gi === 1 && (
            <h4 className="sec" style={{ marginTop: 16 }}>
              Away from the gym
            </h4>
          )}
          <div className="list">
            {list.map(({ id, days }) => {
              const { name, about } = PLAN_COPY[id] ?? { name: id, about: '' }
              return (
                <div key={id} className="item" data-plan={id} {...tappable(() => choose(id, name))}>
                  <span className="lrow-i" style={{ background: 'var(--surface-3)' }}>
                    <Icon
                      name={gi ? (id === 'hotel' ? 'bed' : id === 'dumbbells' ? 'dumbbell' : 'house') : 'clipboard'}
                    />
                  </span>
                  <div className="grow">
                    <div className="tt">{name}</div>
                    <div className="ss">
                      {`${days} days per week`} · {about}
                    </div>
                  </div>
                  <Icon name="chevronRight" className="chev" />
                </div>
              )
            })}
          </div>
        </Fragment>
      ))}
    </>
  )
}

export const starterPlanSheet = () => ui().openSheet((close) => <StarterPlanChooser close={close} />)
