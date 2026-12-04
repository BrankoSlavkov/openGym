import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// A past workout's detail sheet. Discord (rubik_97): drop-set weights were counted in the volume
// but never listed, and supersets were not shown at all. Discord 'Improvement ideas': an exercise
// opens its own history from here, and the workout can be copied as text.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { workoutDetailSheet } from './sheets.ts'
import { EXDB } from './lib/exercises-data.ts'
import { workoutOption } from './lib/workout-options.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from './test-mount.ts'

const lifts = EXDB.filter((e) => e.bp !== 'cardio' && e.eq === 'barbell')
  .slice(0, 3)
  .map((e) => e.id)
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

// The exercise detail and history sheets open from the lazy Solid chunk (B4).
beforeAll(() => loadSheets())

function mountTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}

const workout = (entries: import('./lib/domain-types.ts').WorkoutEntry[], extra = {}) => ({
  id: 'w1',
  d: '2026-09-15',
  start: new Date(2026, 8, 15, 17).getTime(),
  end: new Date(2026, 8, 15, 18).getTime(),
  name: 'Push',
  vol: 0,
  prs: [],
  routineIds: [],
  entries,
  ...extra,
})
const done = (w: number, r: number, more = {}) => ({ w, r, done: true, ...more })

let toast: import('vite-plus/test').Mock<ReturnType<typeof useUI.getState>['toast']>
beforeEach(() => {
  toast = vi.fn()
  useUI.setState({ sheets: [], toast })
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', routines: [], workouts: [], active: null })
  useStore.setState({ S, user: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
  vi.unstubAllGlobals()
})

describe('workout detail', () => {
  it("lists a drop-set's drops and a rest-pause set's bursts", () => {
    workoutDetailSheet(
      workout([
        {
          id: lifts[0],
          target: { mode: 'reps' },
          sets: [
            done(100, 8, {
              type: 'dropset',
              drops: [
                { w: 80, r: 6 },
                { w: 60, r: 5 },
              ],
            }),
          ],
        },
        {
          id: lifts[1],
          target: { mode: 'reps' },
          sets: [
            done(60, 16, {
              type: 'restpause',
              clusters: [
                { r: 4, restSec: 15 },
                { r: 2, restSec: 15 },
              ],
            }),
          ],
        },
      ]),
    )
    const rows = [...mountTopSheet().querySelectorAll<HTMLElement>('.wd-ex .ss')].map((el) => el.textContent)
    expect(rows).toEqual(['100×8 ↘ 80×6 ↘ 60×5', '60×10+4+2'])
  })

  it('keeps a superset together under one label, in a flat and in a combined workout', () => {
    const entries = [
      { id: lifts[0], sg: 'sg1', target: { mode: 'reps' }, sets: [done(40, 10)] },
      { id: lifts[1], sg: 'sg1', target: { mode: 'reps' }, sets: [done(20, 12)] },
      { id: lifts[2], target: { mode: 'reps' }, sets: [done(60, 5)] },
    ]
    workoutDetailSheet(workout(entries))
    let host = mountTopSheet()
    let groups = host.querySelectorAll<HTMLElement>('.wd-ss')
    expect(groups).toHaveLength(1)
    expect(requiredTestValue(groups[0].querySelector<HTMLElement>('.ss-label')).textContent).toBe('Superset')
    expect(groups[0].querySelectorAll<HTMLElement>('.wd-ex')).toHaveLength(2)
    expect(host.querySelectorAll<HTMLElement>('.wd-ex')).toHaveLength(3)

    useUI.setState({ sheets: [] })
    const combined = entries.map((e, i) => ({ ...e, rid: i < 2 ? 'A' : 'B' }))
    workoutDetailSheet(workout(combined, { routineIds: ['A', 'B'] }))
    host = mountTopSheet()
    expect(host.textContent).toContain('Freestyle') // routines since deleted
    expect(host.querySelectorAll<HTMLElement>('.wd-ss .wd-ex')).toHaveLength(2)
  })

  it('shows an unpaired exercise without a superset label', () => {
    workoutDetailSheet(
      workout([
        { id: lifts[0], sg: 'sg1', target: { mode: 'reps' }, sets: [done(40, 10)] },
        { id: lifts[1], target: { mode: 'reps' }, sets: [done(20, 12)] },
      ]),
    )
    expect(mountTopSheet().querySelector<HTMLElement>('.wd-ss')).toBeNull()
  })

  it("opens the exercise's history from its row", () => {
    const w = workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(60, 5)] }])
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const row = mountTopSheet().querySelector<HTMLElement>('.wd-ex')
    // the row is no button (it holds the picture's own button): its text is, stretched over it
    expect(requiredTestValue(row).getAttribute('role')).toBeNull()
    interact(() => {
      requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.tap-main')).click()
    })
    expect(useUI.getState().sheets).toHaveLength(2)
    const history = mountTopSheet()
    expect(history.textContent).toContain('Exercise history')
    expect(history.textContent).toContain('60×5')
  })

  it("opens the exercise's description from its thumbnail, not the history (#805)", () => {
    const w = workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(60, 5)] }])
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const thumb = mountTopSheet().querySelector<HTMLElement>('.wd-ex .wd-thumb')
    expect(requiredTestValue(thumb).tagName).toBe('BUTTON')
    interact(() => {
      requiredTestValue(thumb).click()
    })
    expect(useUI.getState().sheets).toHaveLength(2)
    const detail = mountTopSheet()
    expect(detail.querySelector<HTMLElement>('.exdetail-name')).not.toBeNull()
    expect(detail.textContent).not.toContain('Exercise history')
  })

  it('copies the workout as text, with the note as it stands in the box', async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve())
    // oxlint-disable-next-line typescript/no-misused-spread -- The fixture copies enumerable overrides, not browser prototypes.
    vi.stubGlobal('navigator', { ...Object.assign({}, navigator), clipboard: { writeText } })
    const w = workout([
      { id: lifts[0], target: { mode: 'reps' }, sets: [done(60, 5, { phase: 'warmup' }), done(80, 5)] },
    ])
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const host = mountTopSheet()
    const note = host.querySelector('textarea')
    interact(() => {
      requiredTestValue(
        requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(note).constructor.prototype, 'value')).set,
      ).call(note, 'Good day')
      requiredTestValue(note).dispatchEvent(new Event('input', { bubbles: true }))
    })
    const option = workoutOption(host, 'Copy as text')
    await interactAsync(async () => {
      requiredTestValue(option).click()
    })
    expect(writeText).toHaveBeenCalledTimes(1)
    const text = writeText.mock.calls[0][0]
    expect(requiredTestValue(text).split('\n')[0]).toMatch(/^Push · /)
    expect(text).toContain('\n80×5\n')
    expect(text).not.toContain('60×5')
    expect(requiredTestValue(text).endsWith('\n\nGood day')).toBe(true)
    expect(toast).toHaveBeenCalledWith('Copied')
  })

  // One rule for both: a superset paired across two routines of a combined session is shown apart
  // in the sheet, each under its own routine, and the copied text does not call it a superset.
  it("groups a combined session's supersets the same way in the sheet and in the copied text", async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve())
    // oxlint-disable-next-line typescript/no-misused-spread -- The fixture copies enumerable overrides, not browser prototypes.
    vi.stubGlobal('navigator', { ...Object.assign({}, navigator), clipboard: { writeText } })
    const w = workout(
      [
        { id: lifts[0], rid: 'A', sg: 'x', target: { mode: 'reps' }, sets: [done(40, 10)] },
        { id: lifts[1], rid: 'B', sg: 'x', target: { mode: 'reps' }, sets: [done(20, 12)] },
        { id: lifts[2], rid: 'B', target: { mode: 'reps' }, sets: [done(60, 5)] },
      ],
      { routineIds: ['A', 'B'] },
    )
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const host = mountTopSheet()
    expect(host.querySelector<HTMLElement>('.wd-ss')).toBeNull()
    expect(host.querySelectorAll<HTMLElement>('.wd-ex')).toHaveLength(3)
    const option = workoutOption(host, 'Copy as text')
    await interactAsync(async () => {
      requiredTestValue(option).click()
    })
    expect(writeText.mock.calls[0][0]).not.toContain('Superset')
  })

  it('says so when the clipboard refuses', async () => {
    vi.stubGlobal('navigator', {
      // oxlint-disable-next-line typescript/no-misused-spread -- The fixture copies enumerable overrides, not browser prototypes.
      ...Object.assign({}, navigator),
      clipboard: { writeText: () => Promise.reject(new Error('denied')) },
    })
    document.execCommand = () => false
    workoutDetailSheet(workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(60, 5)] }]))
    const host = mountTopSheet()
    const option = workoutOption(host, 'Copy as text')
    await interactAsync(async () => {
      requiredTestValue(option).click()
    })
    expect(toast).toHaveBeenCalledWith('Could not copy')
    Reflect.deleteProperty(document, 'execCommand')
  })
})

// #447: the workout as a Garmin .fit activity, saved as a download in the browser.
describe('export as .fit', () => {
  it('saves the saved record as a .fit file named after its day and time', async () => {
    const blobs: Blob[] = []
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob)
      return 'blob:fit'
    })
    const clicked: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download)
    })
    const w = workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(60, 5), done(60, 5)] }])
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const host = mountTopSheet()
    // Stubbed once the sheet is drawn: happy-dom resolves the thumbnail's address through URL.
    vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL, revokeObjectURL: vi.fn() }))
    const option = workoutOption(host, 'Export as .fit file')
    await interactAsync(async () => {
      requiredTestValue(option).click()
    })
    expect(clicked).toHaveLength(1)
    expect(clicked[0]).toMatch(/^repledger-2026-09-15-\d{4}\.fit$/)
    const bytes = new Uint8Array(await blobs[0].arrayBuffer())
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe('.FIT')
    expect(toast).toHaveBeenCalledWith('Saved. Garmin Connect can take it from here.')
    click.mockRestore()
  })

  it('says so when the workout cannot be written', async () => {
    workoutDetailSheet({ id: 'x', name: 'Nowhen', entries: [], prs: [] })
    const host = mountTopSheet()
    const option = workoutOption(host, 'Export as .fit file')
    await interactAsync(async () => {
      requiredTestValue(option).click()
    })
    expect(toast).toHaveBeenCalledWith('Could not create the file')
  })
})

describe('workout detail: time per exercise', () => {
  const T0 = workout([]).start // the fixture's own clock, so the ticks fall inside it in any time zone
  const at = (min: number) => T0 + min * 60000
  it('shows how long each exercise took, from its ticks', () => {
    workoutDetailSheet(
      workout([
        { id: lifts[0], target: { mode: 'reps' }, sets: [done(100, 5, { at: at(4) }), done(100, 5, { at: at(8) })] },
        { id: lifts[1], target: { mode: 'reps' }, sets: [done(60, 8, { at: at(20) })] },
      ]),
    )
    const lines = [...mountTopSheet().querySelectorAll<HTMLElement>('.wd-ex .grow')].map((el) => el.textContent)
    expect(lines[0]).toContain('8 min')
    expect(lines[1]).toContain('12 min')
  })

  it('shows none for a workout without tick times', () => {
    workoutDetailSheet(workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(100, 5)] }]))
    expect(requiredTestValue(mountTopSheet().querySelector<HTMLElement>('.wd-ex .grow')).textContent).not.toContain(
      'min',
    )
  })
})

// v1.4.4 (Discord, seals: "a lot of buttons and options, a huge list"): the sheet shows the
// workout, the note, Edit and Repeat; the rest is one "Workout options" row away, each once.
describe('workout detail: one options row instead of a column of buttons', () => {
  it('shows Edit workout, Repeat today and Workout options, and the tour anchors it points at', () => {
    const w = workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(80, 5)] }])
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const host = mountTopSheet()
    const buttons = [...host.querySelectorAll('button')].map((b) => b.textContent.trim())
    expect(buttons).toContain('Edit workout')
    expect(buttons).toContain('Repeat today')
    for (const label of [
      'Change date & time',
      'Change duration',
      'Save as routine',
      'Copy as text',
      'Share with a friend',
      'Share as image',
      'Save as PDF',
      'Export as .fit file',
      'Delete workout',
    ])
      expect(host.textContent, label).not.toContain(label)
    for (const anchor of ['wd-edit', 'wd-note', 'wd-options'])
      expect(host.querySelector<HTMLElement>(`[data-tour="${anchor}"]`), anchor).toBeTruthy()
    const row = host.querySelector<HTMLElement>('[data-tour="wd-options"]')
    expect(requiredTestValue(row).getAttribute('role')).toBe('button')
    expect(requiredTestValue(row).getAttribute('tabindex')).toBe('0')
    expect(requiredTestValue(row).textContent).toContain('Workout options')
  })

  it('opens the options as one menu over the sheet: when, keep, share, and Delete last on its own', () => {
    const w = workout([{ id: lifts[0], target: { mode: 'reps' }, sets: [done(80, 5)] }])
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const host = mountTopSheet()
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('[data-tour="wd-options"]')).click())
    expect(useUI.getState().sheets.length).toBe(2)
    const menu = mountTopSheet()
    const groups = [...menu.querySelectorAll<HTMLElement>('.menu-group')].map((g) =>
      [...g.querySelectorAll<HTMLElement>('.menu-item .tt')].map((e) => e.textContent),
    )
    expect(groups).toEqual([
      ['Change date & time', 'Change duration', 'Save as routine'],
      ['Share with a friend', 'Share as image', 'Copy as text', 'Save as PDF', 'Export as .fit file'],
      ['Delete workout'],
    ])
    expect(requiredTestValue(menu.querySelector<HTMLElement>('.menu-item.danger .tt')).textContent).toBe(
      'Delete workout',
    )
  })
})
