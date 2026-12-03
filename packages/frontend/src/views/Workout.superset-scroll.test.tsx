// @vitest-environment happy-dom
import { rectFixture } from './dom.test-util.ts'
import type { ActiveEntry, ActiveSession, WorkoutView } from '../lib/domain-types.ts'
import { requiredTestValue } from '../test-required.ts'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { workoutView } from './workout/workout-screen.test-util.ts'
import { freshDom } from './workout/fresh-dom.test-util.ts'
import { refreshMockStores } from './workout/mock-store.test-util.ts'
import { effortPickerSheet } from '../sheets.tsx'
import { menuItemsOf } from '../lib/menu-items.ts'
import { interactAsync, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

// A menu's actions in order, whether it came as one list or in groups (menuSheet `sections`).

// In the Cards layout a superset is one card, and a tick that moves the marker to the partner
// centres the partner's next set row. Rating the set instead (RIR or RPE, one picker) closes the
// picker and ticks the set in the same tap, and the sheet's un-pin puts the page back where it
// stood, now and a frame later (components/Modals.jsx): a scroll asked for in that same commit
// was undone a few ms later, every time, and the partner's row stayed below the fold. So the
// card's scroll waits for the restore (afterScrollRestore), and reads the row when the wait is
// over: the store clones the whole state on every write and the row refs are keyed by entry.
const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    timer: null,
    work: null,
    startRest: vi.fn(),
    startWork: vi.fn(),
    toast: vi.fn(),
    menuSheet: vi.fn<typeof import('../sheets.tsx').menuSheet>(),
    stopRest: null as null | import('vite-plus/test').Mock<() => void>,
    stopWork: null as null | import('vite-plus/test').Mock<() => void>,
    afterScrollRestore: vi.fn<typeof import('../components/modals/scroll-restore.ts').afterScrollRestore>((fn) => {
      fn()
      return () => {}
    }),
    scrollRestorePending: vi.fn<typeof import('../components/modals/scroll-restore.ts').scrollRestorePending>(() => false),

storeSnapshot: () => ({
    S: state.S,
    user: null,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
  }),
uiSnapshot: () => ({
    timer: state.timer,
    work: state.work,
    startRest: state.startRest,
    stopRest: state.stopRest,
    stopWork: state.stopWork,
    shiftRestOwner: vi.fn(),
    startWork: state.startWork,
    toast: state.toast,
  }),
}
  state.stopRest = vi.fn(() => {
    state.timer = null
  })
  state.stopWork = vi.fn(() => {
    state.work = null
  })


  return state
})

vi.mock('../store/useStore.ts', async () => {
  const { mockStore } = await import('./workout/mock-store.test-util.ts')
  return { useStore: mockStore(mocks.storeSnapshot) }
})
vi.mock('../store/useUI.ts', async () => {
  const { mockStore } = await import('./workout/mock-store.test-util.ts')
  // A move hands the running rest to its exercise's new index (workout-edits.ts moveUnitAt).
  return {
    useUI: mockStore(mocks.uiSnapshot, (next) => {
      if ('timer' in next) Reflect.set(mocks, 'timer', next.timer ?? null)
      if ('work' in next) Reflect.set(mocks, 'work', next.work ?? null)
    }),
  }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  startFlow: vi.fn(),
  exercisePicker: vi.fn(),
  exConfigSheet: vi.fn(),
  exerciseDetailSheet: vi.fn(),
  finishWorkout: vi.fn(),
  finishWorkoutSheet: vi.fn(),
  exitWorkoutEdit: vi.fn(),
  workoutCompleteSheet: vi.fn(),
  confirmSheet: vi.fn(),
  swapActiveWorkoutExercise: vi.fn(),
  menuSheet: mocks.menuSheet,
  barWeightSheet: vi.fn(),
  exerciseNoteSheet: vi.fn(),
  sessionNoteSheet: vi.fn(),
  renameWorkoutSheet: vi.fn(),
  effortPickerSheet: vi.fn(),
  exerciseHistorySheet: vi.fn(),
  addRoutineToSessionSheet: vi.fn(),
}))
// The Solid screen opens its sheets from their own modules: the same stand-ins as above.
vi.mock('../components/sheets/solid-sheets-lazy.ts', async () => (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('lazy'))
vi.mock('../components/sheets/MenuSheet.solid.tsx', async () => (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('menu'))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', async () => (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('confirm'))
vi.mock('../components/sheets/finish/finish-flow.ts', async () => (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('finish'))
vi.mock('../components/sheets/edit-exit/workout-edit-exit.ts', async () => (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('editExit'))
vi.mock('../components/start/start-flow.ts', async () => (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('start'))
vi.mock('../components/Media.tsx', () => ({ default: () => null }))
vi.mock('../components/modals/scroll-restore.ts', () => ({
  afterScrollRestore: mocks.afterScrollRestore,
  scrollRestorePending: mocks.scrollRestorePending,
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false,
  IS_ANDROID: false,
  BIO: 'biometrics',
}))

let dom: (Window&typeof globalThis)|null, root: TestRoot | null, container: Container|null

// The ids are real library ones so the card has names to show.
const lifted = (id: string, sg?: string|undefined) => ({
  id,
  sg,
  target: { mode: 'reps' as const, sets: 3, reps: 8, weight: 60, restSec: 60 },
  sets: Array.from({ length: 3 }, () => ({ r: 8, w: 60, done: false })),
})

function installDom() {
  // A second mount in one test: the screen drawn before goes first (React's root went with its page).
  root?.unmount()
  dom = freshDom()
  dom.Element.prototype.scrollIntoView = vi.fn()
  dom.requestAnimationFrame = () => 0
  dom.cancelAnimationFrame = () => {}
  container = document.getElementById('root')
  root = mountRoot(requiredTestValue(container))
}

async function mount(entries: ActiveEntry[], cur = 0, active: Partial<ActiveSession> = {}, prep: (() => void) | null = null) {
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    exWeights: {},
    routines: [],
    active: { id: 'active', name: 'Test workout', start: Date.now(), cur, entries, ...active },
  }
  installDom()
  prep?.() // anything the first render must already find on the DOM: the screen's geometry
  await interactAsync(async () => {
    requiredTestValue(root).render(workoutView())
  })
}

async function press(button: HTMLElement|null) {
  expect(button).toBeTruthy()
  await interactAsync(async () => {
    requiredTestValue(button).dispatchEvent(new (requiredTestValue(dom)).Event('click', { bubbles: true }))
  })
}

// The mocked store is a plain snapshot with nothing subscribed to it, so a change reaches the
// DOM only on the next render. Tests that read the screen ask for one.
const rerender = () =>
  interactAsync(async () => {
    refreshMockStores()
  })

beforeEach(() => {
  mocks.timer = null
  mocks.work = null
  // The default runs a queued scroll at once; a test that defers one must not leak that into the next.
  mocks.afterScrollRestore.mockReset()
  mocks.afterScrollRestore.mockImplementation((fn) => {
    fn()
    return () => {}
  })
  mocks.scrollRestorePending.mockReset()
  mocks.scrollRestorePending.mockImplementation(() => false)
  mocks.startRest.mockClear()
  mocks.startWork.mockClear()
  requiredTestValue(mocks.stopRest).mockClear()
  requiredTestValue(mocks.stopWork).mockClear()
  mocks.menuSheet.mockClear()
  vi.mocked(effortPickerSheet).mockClear()
})
afterEach(async () => {
  if (root)
    await interactAsync(async () => {
      requiredTestValue(root).unmount()
    })

  container = null

  root = null
  dom = null
})

describe('the superset card after a rating', () => {
  const superset = () => [lifted('0025', 'g'), lifted('0043', 'g'), lifted('0001', 'h')]
  const partnerFirstRow = () => requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow')[3]
  // scrollIntoView's `this` is the row it was asked to bring in.
  const watchScrolls = () => {
    const seen: Element[] = []
    requiredTestValue(dom).Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
      seen.push(this)
    })
    return seen
  }
  // Where every row stands on a 659 px screen (linkedom lays nothing out): 400 is in view, 889 is
  // below the fold.
  const rowsAt = (top: number) => {
    requiredTestValue(dom).innerHeight = 659
    requiredTestValue(dom).Element.prototype.getBoundingClientRect = () => rectFixture({ top, width: 390, height: 44 })
  }
  // The height the bars at the top (--sat, --conn) measure at. linkedom lays nothing out, so the
  // element Workout.tsx sizes by them reports what the test says.
  const topBars = (px: number) => {
    Object.defineProperty(requiredTestValue(dom).HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return this.style?.height === 'calc(var(--sat) + var(--conn))' ? px : 0
      },
    })
  }

  it.each<'rir' | 'rpe'>(['rir', 'rpe'])(
    '%s: the scroll waits for the sheet to hand the page back, then lands on the partner row',
    async (kind) => {
      await mount(superset(), 0)
      mocks.S = { ...mocks.S, effort: kind }
      await rerender()
      const seen = watchScrolls()
      await press(requiredTestValue(container).querySelector<HTMLElement>('.setrow:not(.done) .effcell.is-empty'))
      const [pickedKind, , pick] = requiredTestValue(vi.mocked(effortPickerSheet).mock.calls.at(-1))
      expect(pickedKind).toBe(kind)
      // The picker closes in this same commit: Modals.tsx hands the page back later.
      const queued: Array<() => void> = []
      mocks.afterScrollRestore.mockImplementationOnce((fn) => {
        queued.push(fn)
        return () => {}
      })
      const rating = kind === 'rpe' ? 8 : 2
      await interactAsync(async () => {
        pick(rating)
      })
      await rerender()
      expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].sets)[0].done).toBe(true)
      expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].sets)[0][kind]).toBe(rating)
      expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
      expect(queued).toHaveLength(1)
      expect(seen).toHaveLength(0)
      // Another write lands before the wait is over. Every write clones the whole state, so the
      // entry the asking render had is under no row ref any more.
      mocks.storeSnapshot().update((s) => {
        requiredTestValue(requiredTestValue(s.active).entries[2].sets)[0].w = 62.5
      })
      await rerender()
      await interactAsync(async () => {
        queued[0]()
      })
      expect(seen).toEqual([partnerFirstRow()])
    },
  )

  it('a plain tick scrolls at once, as it did', async () => {
    await mount(superset(), 0)
    const seen = watchScrolls()
    await press(requiredTestValue(container).querySelector<HTMLElement>('[role="checkbox"]'))
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
    expect(seen).toEqual([partnerFirstRow()])
  })

  it('unpairing during the wait cancels the queued scroll', async () => {
    await mount(superset(), 0)
    mocks.S = { ...mocks.S, effort: 'rir' }
    await rerender()
    const seen = watchScrolls()
    await press(requiredTestValue(container).querySelector<HTMLElement>('.setrow:not(.done) .effcell.is-empty'))
    const [, , pick] = requiredTestValue(vi.mocked(effortPickerSheet).mock.calls.at(-1))
    const cancel = vi.fn()
    const queued: Array<() => void> = []
    mocks.afterScrollRestore.mockImplementationOnce((fn) => {
      queued.push(fn)
      return cancel
    })
    await interactAsync(async () => {
      pick(2)
    })
    await rerender()
    expect(queued).toHaveLength(1)
    // The queued callback never re-checks the pairing: the effect's cleanup is what stops it.
    mocks.storeSnapshot().update((s) => {
      delete requiredTestValue(s.active).entries[0].sg
      delete requiredTestValue(s.active).entries[1].sg
    })
    await rerender()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(seen).toEqual([])
  })

  // The effect also runs on mount, on pairing and on a layout switch. Each used to ask for the
  // same scroll, undone by the sheet those pass through (weigh-in, exercise ⋯, Layout). With the
  // wait in place they would land, and a session would open with its header off screen.
  it('does not scroll on mount when the row is on screen', async () => {
    await mount(superset(), 0, {}, () => rowsAt(400))
    expect(requiredTestValue(dom).Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })
  // Coming back to the session, or a fresh open, with the row below the fold.
  it('brings a row below the fold back on mount, as it always did', async () => {
    await mount(superset(), 1, {}, () => rowsAt(889))
    const scroll = vi.mocked(requiredTestValue(dom).Element.prototype.scrollIntoView)
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(partnerFirstRow())
  })
  it('does not scroll when two exercises are paired', async () => {
    await mount([lifted('0025'), lifted('0043'), lifted('0001')], 0)
    rowsAt(400)
    const seen = watchScrolls()
    mocks.storeSnapshot().update((s) => {
      requiredTestValue(s.active).entries[0].sg = 'g'
      requiredTestValue(s.active).entries[1].sg = 'g'
    })
    await rerender()
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow')).toHaveLength(6)
    expect(seen).toEqual([])
  })
  it('does not scroll on List → Cards', async () => {
    await mount(superset(), 0, { workoutView: 'list' })
    rowsAt(400)
    const seen = watchScrolls()
    mocks.storeSnapshot().update((s) => {
      requiredTestValue(s.active).workoutView = 'cards'
    })
    await rerender()
    expect(seen).toEqual([])
    // …and a marker move after the switch still does, on-screen row or not.
    await press(requiredTestValue(container).querySelector<HTMLElement>('[role="checkbox"]'))
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
    expect(seen).toEqual([partnerFirstRow()])
  })
  // The marker moved while the List was up, where this scroll never runs; the switch back to
  // Cards is not that move. The marker's position is remembered on every run, early return or not.
  // Ticking a set in the list now brings the next member into view there (a superset is one unit,
  // so scrolling to `.wl-unit.cur` would not), but switching back to Cards is not itself a move
  // and must not scroll again.
  it('a marker moved in the List does not scroll again once Cards comes back', async () => {
    await mount(superset(), 0, {}, () => rowsAt(400))
    const seen = watchScrolls()
    mocks.storeSnapshot().update((s) => {
      requiredTestValue(s.active).workoutView = 'list'
    })
    await rerender()
    await press(requiredTestValue(container).querySelector<HTMLElement>('[role="checkbox"]'))
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
    // The tick in the list brought the partner's row into view once.
    expect(seen).toHaveLength(1)
    const afterListTick = seen.length
    mocks.storeSnapshot().update((s) => {
      requiredTestValue(s.active).workoutView = 'cards'
    })
    await rerender()
    // The switch back to Cards is not a marker move: no further scroll.
    expect(seen).toHaveLength(afterListTick)
  })
  // A session started through the weigh-in sheet, its first block tall enough to push the first
  // row partly under the tab bar: off screen by the rule above, but the sheet's restore is still
  // running, and a scroll the marker did not cause never fought that, so it is not asked for.
  it("does not scroll on mount while a sheet's restore is pending, off-screen row or not", async () => {
    mocks.scrollRestorePending.mockImplementation(() => true)
    await mount(superset(), 0, {}, () => rowsAt(630))
    expect(requiredTestValue(dom).Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    expect(mocks.afterScrollRestore).not.toHaveBeenCalled()
    // …while the marker moving inside that same window still asks, through the wait.
    const seen = watchScrolls()
    await press(requiredTestValue(container).querySelector<HTMLElement>('[role="checkbox"]'))
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
    expect(seen).toEqual([partnerFirstRow()])
  })
  // Exercise ⋯ → Move up: the unit changes place and the marker's index follows it. Not a move,
  // so an on-screen row stays where it is.
  it("moving the marker's unit up or down does not scroll", async () => {
    await mount([lifted('0001'), lifted('0025', 'g'), lifted('0043', 'g')], 1, {}, () => rowsAt(400))
    const seen = watchScrolls()
    // Through the exercise's own ⋯ menu, as a thumb does it: the move records the marker's new
    // index itself, which is what tells it apart from a real move.
    await press(requiredTestValue(container).querySelector<HTMLButtonElement>('button[aria-label^="More, "]'))
    const items = menuItemsOf(requiredTestValue(mocks.menuSheet.mock.calls.at(-1))[0])
    await interactAsync(async () => {
      requiredTestValue(requiredTestValue(items.find((i) => i.label === 'Move up')).onClick)()
    })
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).entries[0].id).toBe('0025')
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(0)
    expect(seen).toEqual([])
    // …while the tick that moves the marker to the partner still centres its row.
    await press(requiredTestValue(container).querySelector<HTMLElement>('[role="checkbox"]'))
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
    expect(seen).toEqual([requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow')[3]])
  })
  // Two rows of the same exercise in one superset: the tick from one to the other is a move all
  // the same (judged by index), so rating the first still centres the second, through the wait,
  // with the picker's restore pending.
  it('rating a set in a same-exercise superset still centres the partner row', async () => {
    await mount([lifted('0025', 'g'), lifted('0025', 'g'), lifted('0001')], 0, {}, () => rowsAt(400))
    mocks.S = { ...mocks.S, effort: 'rir' }
    await rerender()
    const seen = watchScrolls()
    await press(requiredTestValue(container).querySelector<HTMLElement>('.setrow:not(.done) .effcell.is-empty'))
    const [, , pick] = requiredTestValue(vi.mocked(effortPickerSheet).mock.calls.at(-1))
    mocks.scrollRestorePending.mockImplementation(() => true)
    const queued: Array<() => void> = []
    mocks.afterScrollRestore.mockImplementationOnce((fn) => {
      queued.push(fn)
      return () => {}
    })
    await interactAsync(async () => {
      pick(2)
    })
    await rerender()
    expect(requiredTestValue(requiredTestValue(mocks.S).active).cur).toBe(1)
    expect(queued).toHaveLength(1)
    await interactAsync(async () => {
      queued[0]()
    })
    expect(seen).toEqual([partnerFirstRow()])
  })
  // The installed app runs under the translucent status bar, and the connection bar sits below it
  // while there is no server: a row up there is not on screen.
  it('a row under the bars at the top counts as off screen', async () => {
    await mount(superset(), 1, {}, () => {
      rowsAt(30)
      topBars(59)
    })
    const scroll = vi.mocked(requiredTestValue(dom).Element.prototype.scrollIntoView)
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(partnerFirstRow())
    // The element it measured with is gone again.
    expect([...document.body.children].some((el) => el instanceof HTMLElement && el.style.height === 'calc(var(--sat) + var(--conn))')).toBe(false)
  })
  it('the same row is on screen where nothing covers the top', async () => {
    await mount(superset(), 1, {}, () => {
      rowsAt(30)
      topBars(0)
    })
    expect(requiredTestValue(dom).Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })
  // The rest and tab bars are fixed over the page: a row under either is not on screen.
  it('a row under the rest bar counts as off screen', async () => {
    await mount(superset(), 0, { workoutView: 'list' })
    rowsAt(400)
    const seen = watchScrolls()
    const bar = document.createElement('div')
    bar.id = 'timer'
    document.body.appendChild(bar)
    requiredTestValue(dom).Element.prototype.getBoundingClientRect = function () {
      return this.id === 'timer' ? rectFixture({ top: 380, height: 279 }) : rectFixture({ top: 400, height: 44 })
    }
    mocks.storeSnapshot().update((s) => {
      requiredTestValue(s.active).workoutView = 'cards'
    })
    await rerender()
    expect(seen).toEqual([requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow')[0]])
  })
})
