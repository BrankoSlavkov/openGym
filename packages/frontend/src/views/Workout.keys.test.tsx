import { rectFixture } from './dom.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Hardware keys on the workout screen (issue #133), against the real store and timers: what a
// key press does to the session, not only what lib/workout-keys.js decides.
import React from 'react'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/', webauthnOK: () => false }))

const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))
const entry = (id: string, done: boolean[], extra: { sg?: string } = {}) => ({
  id,
  target: { sets: done.length, reps: 5, weight: 60 },
  sets: done.map((d) => ({ w: 60, r: 5, done: d })),
  ...extra,
})

let root: TestRoot | null
let container: HTMLElementTagNameMap['div'] | null

function renderWorkout(entries: import('../lib/domain-types.ts').ActiveEntry[], cur: number = 0, extra: { workoutView?: import('../lib/domain-types.ts').WorkoutView } = {}) {
  const S = clone(DEF)
  S.active = {
    id: 'keys-test',
    d: '2026-09-23',
    start: Date.now(),
    routineId: null,
    name: 'Keys',
    bw: null,
    cur,
    entries,
    ...extra,
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  void interact(() =>
    requiredTestValue(root).render(
      <TestRouter initialEntries={['/workout']}>
        <Workout />
      </TestRouter>,
    ),
  )
}

const press = (key: string, target: HTMLElement | null = document.body) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  interact(() => {
    requiredTestValue(target).dispatchEvent(event)
  })
  return event
}
const active = () => useStore.getState().S.active
const doneOf = (idx: number) => requiredTestValue(requiredTestValue(active()).entries[idx].sets).map((s) => s.done)

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })

  container = null

  root = null
})

afterEach(() => {
  if (root) void interact(() => requiredTestValue(root).unmount())
  if (container) requiredTestValue(container).remove()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('workout keys (issue #133)', () => {
  it('Space ticks the next open set of the current exercise and starts its rest', () => {
    renderWorkout([entry('1001', [true, false, false]), entry('1002', [false])])
    const event = press(' ')
    expect(event.defaultPrevented).toBe(true) // the page does not scroll as well
    expect(doneOf(0)).toEqual([true, true, false])
    expect(useUI.getState().timer).not.toBeNull()
    press('Enter')
    expect(doneOf(0)).toEqual([true, true, true])
  })

  it('Space and Enter tick Focus sets through the same handler', () => {
    renderWorkout([entry('1001', [false, false])], 0, { workoutView: 'focus' })
    expect(requiredTestValue(container).querySelector<HTMLElement>('[data-testid="focus-view"]')).toBeTruthy()
    press(' ')
    press('Enter')
    expect(doneOf(0)).toEqual([true, true])
  })

  it('once the exercise on screen is finished, a press brings up the next one and the next press ticks it', () => {
    renderWorkout([entry('1001', [true]), entry('1002', [false, false])])
    press(' ')
    expect(requiredTestValue(active()).cur).toBe(1)
    expect(doneOf(1)).toEqual([false, false])
    press(' ')
    expect(doneOf(1)).toEqual([true, false])
  })

  it('the arrows switch exercise', () => {
    renderWorkout([entry('1001', [false]), entry('1002', [false]), entry('1003', [false])])
    press('ArrowRight')
    expect(requiredTestValue(active()).cur).toBe(1)
    press('ArrowRight')
    expect(requiredTestValue(active()).cur).toBe(2)
    press('ArrowRight')
    expect(requiredTestValue(active()).cur).toBe(2)
    press('ArrowLeft')
    expect(requiredTestValue(active()).cur).toBe(1)
    expect(doneOf(0).concat(doneOf(1), doneOf(2))).toEqual([false, false, false])
  })

  it.each<import('../lib/domain-types.ts').WorkoutView>(['compact', 'list', 'cards', 'focus'])(
    'chip selection moves the highlight without logging sets in %s',
    (workoutView) => {
      renderWorkout(
        [entry('1001', [false]), entry('1002', [false], { sg: 'pair' }), entry('1003', [false], { sg: 'pair' })],
        0,
        { workoutView },
      )
      const chips = () => [...requiredTestValue(container).querySelectorAll<HTMLElement>('.wchip')]
      expect(chips()[0].getAttribute('aria-current')).toBe('step')
      void interact(() => chips()[1].click())
      // Cards and Focus show the tapped unit, so it becomes Current; the list scrolls to it and
      // lights its chip, and Current stays where it was (#323).
      const listy = workoutView === 'compact' || workoutView === 'list'
      expect(requiredTestValue(active()).cur).toBe(listy ? 0 : 1)
      expect(chips()[1].getAttribute('aria-current')).toBe('step')
      expect(chips()[0].hasAttribute('aria-current')).toBe(false)
      void interact(() => chips()[0].click())
      expect(requiredTestValue(active()).cur).toBe(0)
      expect(chips()[0].classList.contains('cur')).toBe(true)
      expect(doneOf(0).concat(doneOf(1), doneOf(2))).toEqual([false, false, false])
    },
  )

  it.each<import('../lib/domain-types.ts').WorkoutView>(['compact', 'list'])(
    'scrolling follows the visible exercise without changing workout progress in %s',
    (workoutView) => {
      renderWorkout([entry('1001', [false]), entry('1002', [false]), entry('1003', [false])], 0, { workoutView })
      const rows = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.wl-unit')]
      const rect = (top: number, bottom: number) => rectFixture({ top, height: bottom - top })
      ;requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.whdr')).getBoundingClientRect = () => rect(0, 100)
      let tops = [-200, 110, 450]
      rows.forEach((row, i) => {
        row.getBoundingClientRect = () => rect(tops[i], tops[i] + 300)
      })
      interact(() => {
        window.dispatchEvent(new Event('scroll'))
        vi.advanceTimersByTime(50)
      })
      expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.wchip[aria-current]')).dataset.unitKey).toBe('1')
      tops = [-550, -240, 110]
      interact(() => {
        window.dispatchEvent(new Event('scroll'))
        vi.advanceTimersByTime(50)
      })
      expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.wchip[aria-current]')).dataset.unitKey).toBe('2')
      expect(requiredTestValue(active()).cur).toBe(0)
      expect(doneOf(0).concat(doneOf(1), doneOf(2))).toEqual([false, false, false])
      tops = [110, 450, 790]
      interact(() => {
        window.dispatchEvent(new Event('scroll'))
        vi.advanceTimersByTime(50)
      })
      expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.wchip[aria-current]')).dataset.unitKey).toBe('0')
    },
  )

  it('in the list, an arrow that moves the current exercise brings it into view', () => {
    const scrolled: Array<Element> = []
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this)
    }
    try {
      renderWorkout([entry('1001', [false]), entry('1002', [false])], 0, { workoutView: 'list' })
      interact(() => {
        vi.advanceTimersByTime(100)
      })
      scrolled.length = 0
      press('ArrowRight')
      interact(() => {
        vi.advanceTimersByTime(100)
      })
      expect(requiredTestValue(active()).cur).toBe(1)
      expect(scrolled).toHaveLength(1)
      expect(scrolled[0].classList.contains('cur')).toBe(true)
      expect(scrolled[0].getAttribute('data-exidx')).toBe('1')
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it("keys typed into a set's field stay in the field", () => {
    renderWorkout([entry('1001', [false, false]), entry('1002', [false])])
    const input = requiredTestValue(container).querySelector<HTMLInputElement>('.setrow input')
    expect(input).toBeTruthy()
    requiredTestValue(input).focus()
    for (const key of [' ', 'Enter', 'ArrowRight']) expect(press(key, input).defaultPrevented).toBe(false)
    expect(doneOf(0)).toEqual([false, false])
    expect(requiredTestValue(active()).cur).toBe(0)
  })

  it('does nothing while a sheet is open on top', () => {
    renderWorkout([entry('1001', [false]), entry('1002', [false])])
    useUI.getState().openSheet(() => null)
    press(' ')
    press('ArrowRight')
    expect(doneOf(0)).toEqual([false])
    expect(requiredTestValue(active()).cur).toBe(0)
  })

  it('a timed set is started rather than ticked, and the next press is its Done', () => {
    const plank = { id: '1001', target: { mode: 'time' as const, sets: 1, sec: 45 }, sets: [{ sec: 45, w: 0, done: false }] }
    renderWorkout([plank])
    press(' ')
    expect(useUI.getState().work).not.toBeNull()
    expect(doneOf(0)).toEqual([false])
    interact(() => {
      vi.advanceTimersByTime(10_000)
    })
    press(' ')
    expect(useUI.getState().work).toBeNull()
    expect(doneOf(0)).toEqual([true])
    expect(requiredTestValue(requiredTestValue(active()).entries[0].sets)[0].sec).toBe(10)
  })

  it('a second press right after it starts a hold does not log the hold at a second', () => {
    // A USB button that bounces, or a double press.
    const plank = { id: '1001', target: { mode: 'time' as const, sets: 1, sec: 45 }, sets: [{ sec: 45, w: 0, done: false }] }
    renderWorkout([plank])
    press(' ')
    interact(() => {
      vi.advanceTimersByTime(200)
    })
    const second = press(' ')
    expect(second.defaultPrevented).toBe(true) // still the workout's key, it just does nothing
    expect(useUI.getState().work).not.toBeNull()
    expect(doneOf(0)).toEqual([false])
    interact(() => {
      vi.advanceTimersByTime(2_000)
    })
    press(' ')
    expect(useUI.getState().work).toBeNull()
    expect(doneOf(0)).toEqual([true])
    expect(requiredTestValue(requiredTestValue(active()).entries[0].sets)[0].sec).toBe(2)
  })

  it('stops listening when the workout screen goes away', () => {
    renderWorkout([entry('1001', [false])])
    void interact(() => requiredTestValue(root).unmount())

    press(' ')
    expect(doneOf(0)).toEqual([false])
  })
})
