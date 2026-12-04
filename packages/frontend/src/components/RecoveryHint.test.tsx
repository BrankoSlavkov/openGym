// @vitest-environment happy-dom
// The recovery card on Home: shown when it helps, put away for the day with the ×.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import RecoveryHint from './RecoveryHint.tsx'
import { todayISO, isoOf } from '../lib/format.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

const clone = (
  v: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(v))
let root: TestRoot, host: HTMLElementTagNameMap['div']
const ago = (n: number) => {
  const x = new Date()
  x.setDate(x.getDate() - n)
  x.setHours(18, 0, 0, 0)
  return { d: isoOf(x), start: x.getTime(), end: x.getTime() + 3600e3 }
}
const sets = () => Array.from({ length: 5 }, () => ({ w: 60, r: 8, done: true }))
const legs = (n: number) => ({
  id: 'l' + n,
  ...ago(n),
  entries: [
    { id: '0043', sets: sets() },
    { id: '0085', sets: sets() },
  ],
})
const upper = (n: number) => ({
  id: 'u' + n,
  ...ago(n),
  entries: [
    { id: '0025', sets: sets() },
    { id: '0027', sets: sets() },
  ],
})

function render() {
  void interact(() => root.render(() => <Card />))
  return host
}
function Card() {
  const S = useStore.select((s) => s.S)
  return <RecoveryHint S={S()} />
}

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  const S = clone(DEF)
  Object.assign(S, {
    unit: 'kg',
    workouts: [legs(12), upper(10), legs(6), upper(4), legs(1)],
    routines: [],
    week: {},
    dayPlan: {},
  })
  useStore.setState({ S, user: null })
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

describe('RecoveryHint', () => {
  it('shows one hint, and the × puts it away for today', () => {
    const el = render()
    expect(el.querySelector<HTMLElement>('.recovery-hint')).toBeTruthy()
    expect(el.textContent).toContain('Your legs are still recovering from yesterday.')
    interact(() => {
      $(el, 'button[aria-label="Hide for today"]').click()
    })
    expect(useStore.getState().S.recoveryHintDay).toBe(todayISO())
    expect(el.querySelector<HTMLElement>('.recovery-hint')).toBeNull()
  })

  it('is not there when switched off', () => {
    useStore.setState({ S: { ...useStore.getState().S, recoveryHint: false } })
    expect(render().querySelector<HTMLElement>('.recovery-hint')).toBeNull()
  })
})
