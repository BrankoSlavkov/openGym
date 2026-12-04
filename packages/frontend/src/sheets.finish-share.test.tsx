import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The finish summary's Share (v1.4.5): right next to the way out, which stays right under the
// numbers, and it opens the same picture sheet as History's "Share as image".
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { finishWorkoutNow } from './sheets.ts'
import { interact, interactAsync, mountRoot, type TestRoot, type Container } from './test-mount.ts'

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
const mounted: TestRoot[] = []
let host: HTMLElementTagNameMap['div']
function renderTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
}
const settle = () => interactAsync(async () => {})

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
beforeEach(() => {
  localStorage.clear()
  useUI.setState({ sheets: [], timer: null, work: null })
  const st = clone(DEF)
  st.routines = [{ id: 'r1', name: 'Push A', ex: [{ id: '0025', sets: 1, reps: 5, weight: 60 }] }]
  st.active = {
    id: 'fin',
    d: '2026-09-28',
    start: Date.now() - 20 * 60000,
    routineIds: ['r1'],
    routineId: 'r1',
    name: 'Push A',
    bw: null,
    cur: 0,
    entries: [{ id: '0025', rid: 'r1', target: { sets: 1, reps: 5, weight: 60 }, sets: [{ w: 60, r: 5, done: true }] }],
  }
  useStore.setState({ S: st, user: null })
})
afterEach(() => {
  mounted.splice(0).forEach((r) => interact(() => r.unmount()))
  document.body.innerHTML = ''
})

describe('finish summary: Share', () => {
  it('sits beside the way out, which still comes right after the numbers', async () => {
    interact(() => finishWorkoutNow())
    renderTopSheet()
    await settle()
    const row = host.querySelector<HTMLElement>('.fin-actions')
    expect(row).toBeTruthy()
    const [done, share] = requiredTestValue(row).querySelectorAll('button')
    expect(done.textContent).toBe('Nice!')
    expect(share.textContent).toBe('Share')
    // Nothing but the numbers and the records list between the title and the way out.
    const tiles = host.querySelector<HTMLElement>('.tiles.fin')
    expect(
      requiredTestValue(tiles).compareDocumentPosition(requiredTestValue(row)) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      requiredTestValue(
        host
          .querySelector<HTMLElement>('.bodymap, [data-keep-in-routine]')
          ?.compareDocumentPosition(requiredTestValue(row)),
      ) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy()
  })

  it('opens the picture sheet for the saved workout: four templates, three sizes, three looks', async () => {
    interact(() => finishWorkoutNow())
    renderTopSheet()
    await settle()
    const before = useUI.getState().sheets.length
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('[data-fin-share]')).click())
    expect(useUI.getState().sheets.length).toBe(before + 1)
    renderTopSheet()
    await settle()
    expect(requiredTestValue(host.querySelector('h3')).textContent).toBe('Share workout')
    expect([...host.querySelectorAll<HTMLElement>('.sharew-tpl button')].map((b) => b.textContent)).toEqual([
      'Classic',
      'Photo',
      'Lifts',
      'Sticker',
    ])
    const labels = [...host.querySelectorAll<HTMLElement>('.share-opts button')].map((b) => b.textContent)
    expect(labels).toEqual(['Story 9:16', 'Portrait 4:5', 'Square 1:1', 'Dark', 'Light', 'Accent'])
  })
})
