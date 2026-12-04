import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from '../components/sheets/sheets-lazy.ts'
import { workoutView } from './workout/workout-screen.test-util.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'
import { sheetNode } from '../components/sheets/top-sheet.test-util.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), unlock: vi.fn() }))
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
const SQUAT = '0043'

let root: TestRoot | null,
  container: HTMLElementTagNameMap['div'] | null,
  sheetRoot: TestRoot | null,
  sheetContainer: HTMLElementTagNameMap['div'] | null

function mount(
  entry: {
    id: string
    target:
      | { sets: number; min: number; speed: number }
      | { sets: number; reps: number }
      | { sets: number; reps: number }
      | { sets: number; reps: number; weight: number }
      | { sets: number; reps: number; weight: number }
      | { sets: number; reps: number; weight: number }
      | { sets: number; reps: number; weight: number }
      | { sets: number; reps: number; weight: number }
      | { sets: number; reps: number; weight: number; intensifier: { type: string; restSec: number } }
    sets:
      | { w: number; r: number; done: boolean }[]
      | { min: number; speed: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
      | { w: number; r: number; done: boolean }[]
    planned?: { sets: number; reps: number; weight: number } | { sets: number; reps: number; weight: number }
    plan?: { kind: string } | { kind: string }
  },
  over = {},
) {
  const S = clone(DEF)
  S.unit = 'lb'
  Object.assign(S, over)
  S.active = {
    id: 'focus-test',
    d: '2026-09-28',
    start: Date.now(),
    routineId: null,
    name: 'Focus',
    bw: null,
    cur: 0,
    workoutView: 'focus',
    entries: [entry],
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  void interact(() => requiredTestValue(root).render(workoutView()))
}

// The rarely used rows sit folded under More (MenuSheet's `more`, v1.4.4): open it like a user would.
const unfold = (c: HTMLDivElement) => {
  const m = c.querySelector<HTMLElement>('.menu-more')
  if (m) void interact(() => m.click())
  return c
}
function openMenu() {
  void interact(() =>
    requiredTestValue(
      requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label="More"]'),
    ).click(),
  )
  const sheet = useUI.getState().sheets.at(-1)
  sheetContainer = document.createElement('div')
  document.body.appendChild(sheetContainer)
  sheetRoot = mountRoot(sheetContainer)
  void interact(() => requiredTestValue(sheetRoot).render(sheetNode(requiredTestValue(sheet))))
  return unfold(sheetContainer)
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})

afterEach(() => {
  if (sheetRoot) void interact(() => requiredTestValue(sheetRoot).unmount())
  if (sheetContainer) sheetContainer.remove()
  if (root) void interact(() => requiredTestValue(root).unmount())
  if (container) container.remove()
  sheetRoot = sheetContainer = container = null
  useUI.getState().stopRest()
})

// The Solid sheets come in a chunk of their own: loaded first, a sheet is on the stack as its opener returns.
beforeAll(() => loadSheets())

describe('Focus workout view', () => {
  // beta 11-08: the band chips were on the set list only.
  it('picks the bands of the set on screen, as the list does', () => {
    mount(
      { id: SQUAT, target: { sets: 1, reps: 10 }, sets: [{ w: 0, r: 10, done: false }] },
      {
        bands: [{ id: 'b-red', name: 'Red', color: '#eb5757', level: 'Heavy' }],
        bandEx: { [SQUAT]: true },
      },
    )
    const chip = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.focus-bands .chip.band')].find((b) =>
      b.textContent.includes('Red'),
    )
    expect(chip).toBeTruthy()
    expect(requiredTestValue(chip).textContent).toContain('Heavy')
    void interact(() => requiredTestValue(chip).click())
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].bands).toEqual([
      'b-red',
    ])
  })

  // FocusView.css spaces the steppers and greys a finished set's numbers through .focus-set,
  // which the set's wrapper had lost: the label sat closer to the stepper above it than to its own.
  it('gives the set its focus-set class, with complete once it is done', () => {
    mount({
      id: SQUAT,
      target: { sets: 2, reps: 5 },
      sets: [
        { w: 95, r: 5, done: true },
        { w: 95, r: 5, done: false },
      ],
    })
    const set = requiredTestValue(container).querySelector<HTMLElement>('[data-testid="focus-set"]')
    expect(requiredTestValue(set).classList.contains('focus-set')).toBe(true)
  })

  it('omits a plan that repeats the prescription and keeps plate guidance in the badge row', () => {
    mount({
      id: SQUAT,
      target: { sets: 1, reps: 5, weight: 95 },
      planned: { sets: 1, reps: 5, weight: 95 },
      plan: { kind: 'up' },
      sets: [{ w: 95, r: 5, done: false }],
    })

    const summary = requiredTestValue(container).querySelector<HTMLElement>('.focus-prescription')
    expect(requiredTestValue(summary).textContent).not.toContain('Plan:')
    const plate = requiredTestValue(summary).querySelector<HTMLElement>('.focus-badge.plate')
    expect(plate).toBeTruthy()
    expect(requiredTestValue(plate).textContent).toContain('25 per side')
    expect(requiredTestValue(container).querySelector<HTMLElement>('.plateline')).toBeNull()
  })

  it('shows only a changed plan as a badge because the prescription already shows today', () => {
    mount({
      id: SQUAT,
      target: { sets: 4, reps: 8, weight: 95 },
      planned: { sets: 3, reps: 5, weight: 95 },
      plan: { kind: 'up' },
      sets: Array.from({ length: 4 }, () => ({ w: 95, r: 8, done: false })),
    })

    const summary = requiredTestValue(container).querySelector<HTMLElement>('.focus-prescription')
    const plan = requiredTestValue(summary).querySelector<HTMLElement>('.focus-badge.plan')
    expect(plan).toBeTruthy()
    expect(requiredTestValue(plan).textContent).toBe('Plan: 3 × 5')
    expect(requiredTestValue(summary).textContent).toContain('8 Reps')
    expect(requiredTestValue(summary).textContent).not.toContain('today')
  })

  it('offers the per-exercise progression switch and marks the current exercise', () => {
    mount({ id: SQUAT, target: { sets: 1, reps: 5, weight: 95 }, sets: [{ w: 95, r: 5, done: false }] })

    const item = [...openMenu().querySelectorAll<HTMLElement>('.menu-item')].find(
      (el) => el.querySelector<HTMLElement>('.tt')?.textContent === 'Don’t count for progression',
    )
    expect(item).toBeTruthy()
    void interact(() => requiredTestValue(item).click())

    expect(requiredTestValue(useStore.getState().S.active).entries[0].noProg).toBe(true)
    const status = requiredTestValue(container).querySelector<HTMLElement>('.focus-prescription .focus-badge.warning')
    expect(status).toBeTruthy()
    expect(requiredTestValue(status).textContent).toContain('Not counted for progression')
    expect(requiredTestValue(container).querySelector<HTMLElement>('.noprog')).toBeNull()
  })

  // Discord: "In Focus mode, how do I add an extra set?" The ⋯ menu has it now, with the warm-up,
  // like the Cards layout's buttons; the new set is the one on screen when the others are done.
  it('adds a set and a warm-up set from the exercise menu', () => {
    mount({
      id: SQUAT,
      target: { sets: 2, reps: 5, weight: 95 },
      sets: [
        { w: 95, r: 5, done: true },
        { w: 95, r: 5, done: true },
      ],
    })
    const pick = (label: string | undefined) => {
      const item = [...openMenu().querySelectorAll<HTMLElement>('.menu-item')].find(
        (el) => el.querySelector<HTMLElement>('.tt')?.textContent === label,
      )
      expect(item, label).toBeTruthy()
      void interact(() => requiredTestValue(item).click())
      void interact(() => requiredTestValue(sheetRoot).unmount())
      requiredTestValue(sheetContainer).remove()
      sheetRoot = sheetContainer = null
    }
    pick('Add set')
    const sets = () => requiredTestValue(useStore.getState().S.active).entries[0].sets
    expect(sets()).toHaveLength(3)
    expect(requiredTestValue(sets())[2]).toMatchObject({ w: 95, r: 5, done: false })
    expect(requiredTestValue(container).querySelectorAll<HTMLButtonElement>('.focus-dots button')).toHaveLength(3)
    expect(
      requiredTestValue(
        requiredTestValue(container).querySelector<HTMLButtonElement>('.focus-dots button.active'),
      ).getAttribute('aria-label'),
    ).toBe('Set 3')
    pick('Add warm-up set')
    expect(sets()).toHaveLength(4)
    expect(requiredTestValue(sets()).filter((row) => row.phase === 'warmup' || row.warmup)).toHaveLength(1)
  })

  it("title-cases the exercise menu's heading like the Cards layout does", () => {
    mount({ id: SQUAT, target: { sets: 1, reps: 5, weight: 95 }, sets: [{ w: 95, r: 5, done: false }] })
    expect(requiredTestValue(openMenu().querySelector<HTMLElement>('h3')).className).toBe('capitalize')
  })

  it('uses the exercise rest-pause duration for a new burst', () => {
    mount({
      id: SQUAT,
      target: { sets: 1, reps: 5, weight: 95, intensifier: { type: 'restpause', restSec: 7 } },
      sets: [{ w: 95, r: 5, done: false }],
    })

    void interact(() =>
      requiredTestValue(
        requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label="Set menu"]'),
      ).click(),
    )
    const sheet = useUI.getState().sheets.at(-1)
    sheetContainer = document.createElement('div')
    document.body.appendChild(sheetContainer)
    sheetRoot = mountRoot(sheetContainer)
    void interact(() => requiredTestValue(sheetRoot).render(sheetNode(requiredTestValue(sheet))))
    const item = [...sheetContainer.querySelectorAll<HTMLElement>('.menu-item')].find(
      (el) => el.querySelector<HTMLElement>('.tt')?.textContent === 'Add burst',
    )
    void interact(() => requiredTestValue(item).click())

    expect(
      requiredTestValue(
        requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].clusters,
      )[0].restSec,
    ).toBe(7)
  })
})

// The speed stepper follows the profile's speed unit like the set row does (lib/speed.js): shown,
// stepped and typed in mph, stored in km/h. It used to say km/h whatever the setting.
describe('Focus view cardio speed', () => {
  const BIKE = '2138' // stationary bike, cardio
  const bike = () => ({ id: BIKE, target: { sets: 1, min: 20, speed: 8 }, sets: [{ min: 20, speed: 8, done: false }] })
  const cell = () =>
    requiredTestValue(
      requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label="Increase speed"]'),
    ).closest('.stp-w')
  const stored = () => requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].speed
  const type = (value: string) => {
    const input = requiredTestValue(cell()).querySelector('input')
    interact(() => {
      requiredTestValue(
        requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set,
      ).call(input, value)
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
  }

  it('reads, steps and takes typing in mph for a profile in pounds, and stores km/h', () => {
    mount(bike())
    expect(requiredTestValue(requiredTestValue(cell()).querySelector<HTMLElement>('.stp-l')).textContent).toBe(
      'Speed (mph)',
    )
    expect(requiredTestValue(requiredTestValue(cell()).querySelector('input')).value).toBe('4.97') // 8 km/h
    void interact(() =>
      requiredTestValue(
        requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label="Increase speed"]'),
      ).click(),
    )
    expect(stored()).toBe(8.8)
    type('6')
    expect(stored()).toBe(9.66)
  })

  it('follows a chosen unit over the weight unit, and leaves km/h as it was', () => {
    mount(bike(), { unit: 'kg', speedUnit: 'mph' })
    expect(requiredTestValue(requiredTestValue(cell()).querySelector<HTMLElement>('.stp-l')).textContent).toBe(
      'Speed (mph)',
    )
    void interact(() => requiredTestValue(root).unmount())
    requiredTestValue(container).remove()
    mount(bike(), { speedUnit: 'kmh' })
    expect(requiredTestValue(requiredTestValue(cell()).querySelector<HTMLElement>('.stp-l')).textContent).toBe(
      'Speed (km/h)',
    )
    expect(requiredTestValue(requiredTestValue(cell()).querySelector('input')).value).toBe('8')
    void interact(() =>
      requiredTestValue(
        requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label="Increase speed"]'),
      ).click(),
    )
    expect(stored()).toBe(8.5)
  })
})
