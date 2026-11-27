// The starter plans' names and the loader (migration-plan.md, B8; was part of StarterPlan.tsx): a plain
// module the chooser sheet (StarterPlan.solid.tsx) and sheets.tsx share.
import { profileEquipment } from '../../lib/equipment.ts'
import { profileMachines } from '../../lib/machine-kinds.ts'
import { DAYN } from '../../lib/format.ts'
import { buildStarterPlan } from '../../lib/starter.ts'
import type { EquipProfile, Routine } from '../../lib/domain-types.ts'
import { toast, update } from './shared/store.ts'

/* ============================ starter plan ============================ */
// Plan names and blurbs.
export const PLAN_COPY: Record<string, { name: string; about: string }> = {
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
export const dayList = (days: readonly number[]) => new Intl.ListFormat('en-GB').format(days.map((d) => DAYN[d] ?? ''))
