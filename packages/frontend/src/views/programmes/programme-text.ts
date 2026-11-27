// The programme screens' plain reading (migration-plan.md, C7b; was in Programmes.tsx): the starter
// programmes' names and blurbs, the week and schedule summaries, and the lifts a week can give a
// %1RM. The model itself is lib/programmes.ts.
import { DAYS, fmtNum, weekOrder, weekStartOf } from '../../lib/format.ts'
import { effortOf, modeOf, isBw } from '../../lib/history.ts'
import { REST } from '../../lib/rotation.ts'
import { cleanWeek, programmeRoutineIds, rpeAs } from '../../lib/programmes.ts'
import type { AppState, Programme, ProgrammeWeek, RoutineSlot } from '../../lib/domain-types.ts'

// Names and blurbs of the starter programmes (lib/starter.ts).
export const STARTER_COPY: Record<string, (() => { name: string; about: string }) | undefined> = {
  'strength-4': () => ({
    name: 'Strength block, 4 weeks',
    about: 'Three days on the 5×5 routines, a little heavier every week, then a light week to bounce back.',
  }),
  'hypertrophy-6': () => ({
    name: 'Upper / lower by effort, 6 weeks',
    about: 'Four days. Your progression picks the weights, the effort climbs to RPE 9, then a deload.',
  }),
  'linear-12': () => ({
    name: 'Linear 5×5 style, 12 weeks',
    about: 'Three days of plain linear progression, with a deload every fourth week.',
  }),
}

export const RPES = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10]
export const rpeText = (rpe: number, S: AppState) => {
  const r = rpeAs(rpe, effortOf(S))
  return `${r.k} ${fmtNum(r.v)}`
}

export function weekSummary(w: ProgrammeWeek, S: AppState) {
  const c = cleanWeek(w)
  const parts: string[] = []
  if (c.deload) parts.push('Deload week')
  if (c.rpe != null) parts.push(rpeText(c.rpe, S))
  const n = Object.values(c.t || {}).filter((x) => x.pct != null).length
  if (n) parts.push(n === 1 ? `${n} lift at a %1RM` : `${n} lifts at a %1RM`)
  return parts.length ? parts.join(' · ') : 'Nothing set, progression as usual'
}

export function scheduleSummary(S: AppState, p: Programme) {
  const name = (id: string) => (id === REST ? 'Rest day' : (S.routines || []).find((r) => r.id === id)?.name)
  if (p.sequence) return p.sequence.map(name).filter(Boolean).join(' → ')
  return weekOrder(weekStartOf(S))
    .filter((d) => p.days?.[d]?.length)
    .map((d) => `${DAYS[d]} ${(p.days?.[d] || []).map(name).filter(Boolean).join(' + ')}`)
    .join(' · ')
}

/** The exercises a programme can give a %1RM: loaded, rep-counted lifts of its routines, once each. */
export function liftsOf(S: AppState, p: Programme): RoutineSlot[] {
  const ids = programmeRoutineIds(S, p)
  const out = new Map<string, RoutineSlot>()
  for (const r of S.routines || []) {
    if (!ids.includes(r.id)) continue
    for (const cfg of r.ex || []) if (!out.has(cfg.id) && modeOf(cfg) === 'reps' && !isBw(cfg)) out.set(cfg.id, cfg)
  }
  return [...out.values()]
}

export const cloneWeek = (v: ProgrammeWeek): ProgrammeWeek => JSON.parse(JSON.stringify(v))
