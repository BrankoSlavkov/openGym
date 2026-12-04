import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Tempo in the workout (#572): the exercise's tempo shows as a tag that opens the guide, and a
// set can be given its own from its menu, which the tag then follows.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from '../components/sheets/sheets-lazy.ts'
import { workoutView } from './workout/workout-screen.test-util.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'
import { sheetNode } from '../components/sheets/top-sheet.test-util.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
  restOver: vi.fn(),
  queueTones: vi.fn(() => () => {}),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
const clone = (
  value: Pick<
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
) => JSON.parse(JSON.stringify(value))
const BENCH = '0025'
const mounted: TestRoot[] = []
let root: TestRoot | null, container: HTMLElementTagNameMap['div'] | null
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r: TestRoot) => r.unmount())
  })
  if (root) void interact(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})
function mount(
  sets:
    | { w: number; r: number; done: boolean }[]
    | {
        w: number
        r: number
        done: boolean
        sides: { L: { w: number; r: number; done: boolean }; R: { w: number; r: number; done: boolean } }
      }[],
  target: import('../lib/domain-types.ts').EntryTarget = { mode: 'reps', sets: 2, reps: 8, tempo: '3-1-1-0' },
) {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', workoutView: 'list' })
  S.active = {
    id: 'a',
    d: '2026-10-09',
    start: Date.now(),
    routineId: null,
    name: 'Push',
    bw: null,
    cur: 0,
    workoutView: 'list',
    entries: [{ id: BENCH, target, sets }],
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  void interact(() => requiredTestValue(root).render(workoutView()))
}
const renderTop = () => {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const r = mountRoot(host)
  mounted.push(r)
  interact(() => r.render(sheetNode(requiredTestValue(sheet))))
  return host
}

// The Solid sheets come in a chunk of their own: loaded first, a sheet is on the stack as its opener returns.
beforeAll(() => loadSheets())

describe('tempo in the workout', () => {
  it('shows the exercise’s tempo and opens the guide for the set up next', () => {
    mount([
      { w: 80, r: 8, done: true },
      { w: 80, r: 6, done: false },
    ])
    const tag = requiredTestValue(container).querySelector<HTMLElement>('.tempo-tag')
    expect(requiredTestValue(tag).textContent).toContain('Tempo 3-1-1-0')
    void interact(() => requiredTestValue(tag).click())
    const guide = renderTop()
    expect(guide.textContent).toContain('6 reps')
    expect(guide.textContent).toContain('30 s under tension')
  })
  // QA 1.4.5: a per-side set's row holds both sides' reps (12 = 6 a side), and the guide counted all
  // twelve for one arm.
  it('counts one side’s reps for a per-side set, the side up next', () => {
    const side = (r: number, done: boolean) => ({ w: 10, r, done })
    mount([{ w: 10, r: 12, done: false, sides: { L: side(6, true), R: side(5, false) } }], {
      mode: 'reps',
      sets: 1,
      reps: 12,
      side: true,
      tempo: '3-1-1-0',
    })
    void interact(() =>
      requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.tempo-tag')).click(),
    )
    expect(renderTop().textContent).toContain('5 reps')
  })
  it('no tempo, no tag', () => {
    mount([{ w: 80, r: 8, done: false }], { mode: 'reps', sets: 1, reps: 8 })
    expect(requiredTestValue(container).querySelector<HTMLElement>('.tempo-tag')).toBeNull()
  })
  it('a set’s own tempo from its menu, which the tag follows', () => {
    mount([
      { w: 80, r: 8, done: true },
      { w: 80, r: 8, done: false },
    ])
    void interact(() => requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow .n')[1].click())
    const menu = renderTop()
    void interact(() => requiredTestValue(menu.querySelector<HTMLElement>('.menu-more')).click())
    const item = [...menu.querySelectorAll<HTMLElement>('.menu-item')].find(
      (el) => el.querySelector<HTMLElement>('.tt')?.textContent === 'Tempo',
    )
    void interact(() => requiredTestValue(item).click())
    const sheet = renderTop()
    interact(() =>
      requiredTestValue(
        [...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === '5-0-X-0'),
      ).click(),
    )
    interact(() =>
      requiredTestValue(
        [...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Save'),
      ).click(),
    )
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1].tempo).toBe('5-0-X-0')
    expect(
      requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.tempo-tag')).textContent,
    ).toContain('5-0-X-0')
  })
})
