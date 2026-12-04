import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// A note on one set: set menu → Note writes it on the row, a quiet line under the row shows it,
// and a tap on that line edits it.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { workoutView } from './workout/workout-screen.test-util.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'
import { sheetNode } from '../components/sheets/top-sheet.test-util.ts'
import { loadSheets } from '../sheets.ts'

// The Solid sheets load on first use; loaded ahead, they open in the same tick.
beforeAll(() => loadSheets())

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
  restOver: vi.fn(),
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
  sets: { w: number; r: number; done: boolean }[] | { w: number; r: number; done: boolean; note: string }[],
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
    entries: [{ id: BENCH, target: { mode: 'reps', sets: 2, reps: 8 }, sets }],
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
const typeInto = (input: HTMLTextAreaElement | null, v: string) =>
  interact(() => {
    requiredTestValue(
      requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set,
    ).call(input, v)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })

describe('a note on one set', () => {
  it('is written from the set menu and shown under its row', () => {
    mount([
      { w: 80, r: 8, done: true },
      { w: 80, r: 8, done: false },
    ])
    expect(requiredTestValue(container).querySelector<HTMLElement>('.setnote-line')).toBeNull()
    void interact(() => requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow .n')[1].click())
    const menu = renderTop()
    const item = [...menu.querySelectorAll<HTMLElement>('button, [role="button"], .menu-item')].find((el) =>
      el.textContent.includes('A word about this set'),
    )
    void interact(() => requiredTestValue(item).click())
    const sheet = renderTop()
    typeInto(sheet.querySelector('textarea'), 'grip slipped')
    interact(() =>
      requiredTestValue(
        [...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Save'),
      ).click(),
    )
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1].note).toBe(
      'grip slipped',
    )
    expect(
      requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.setnote-line')).textContent,
    ).toBe('grip slipped')
  })
  it('an empty note removes it', () => {
    mount([{ w: 80, r: 8, done: true, note: 'old' }])
    void interact(() =>
      requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.setnote-line')).click(),
    )
    const sheet = renderTop()
    interact(() =>
      requiredTestValue(
        [...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Remove note'),
      ).click(),
    )
    expect('note' in requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0]).toBe(false)
  })
})
