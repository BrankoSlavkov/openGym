/** @jsxImportSource @solidjs/web */
import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// "Repeat today" in a saved workout's sheet (#58): a new freestyle session dated today, seeded
// from this workout; the record itself is left as it is.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { loadSolidSheets, workoutDetailSheet } from './sheets.tsx'

// The weigh-in sheet is Solid (B2), loaded on first use; loaded ahead, it opens in the same tick.
beforeAll(() => loadSolidSheets())
import { setNav } from './lib/nav.ts'
import { EXDB } from './lib/exercises.ts'
import { todayISO } from './lib/format.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []
const [A, B] = EXDB.filter((e) => e.bp !== 'cardio')
  .slice(0, 2)
  .map((e) => e.id)
const workout = () => ({
  id: 'w-old',
  d: '2026-09-10',
  start: 1,
  end: 2,
  name: 'Push',
  prs: [],
  routineIds: ['r1'],
  entries: [
    {
      id: A,
      rid: 'r1',
      target: { mode: 'reps', reps: 8, weight: 40 },
      sets: [
        { w: 45, r: 8, done: true },
        { w: 45, r: 7, done: true },
      ],
    },
    { id: 'deleted-custom', target: { mode: 'reps', reps: 8 }, sets: [{ w: 10, r: 8, done: true }] },
    { id: B, rid: 'r1', target: { mode: 'reps', reps: 10, weight: 30 }, sets: [{ w: 35, r: 10, done: true }] },
  ],
})

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const button = (host: HTMLDivElement, label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === label)

describe('WorkoutDetail — repeat today', () => {
  let navigated: string|number|null

  beforeEach(() => {
    navigated = null
    setNav((to) => {
      navigated = to
    })
    useUI.setState({ sheets: [], toastMsg: '' })
    useStore.setState((s) => ({ S: { ...s.S, workouts: [], routines: [], active: null, weighIn: false } }))
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('starts a freestyle session today from this workout and leaves the record alone', () => {
    const saved = workout()
    useStore.setState((s) => ({ S: { ...s.S, workouts: [saved] } }))
    const host = (workoutDetailSheet(saved), renderTop())
    interact(() => {
      requiredTestValue(button(host, 'Repeat today')).click()
    })
    const active = useStore.getState().S.active
    expect(active).toMatchObject({ d: todayISO(), routineIds: [], name: 'Push', cur: 0, bw: null })
    expect(requiredTestValue(active).entries.map((e) => e.id)).toEqual([A, B])
    expect(requiredTestValue(requiredTestValue(active).entries[0].sets).map((s) => [s.w, s.r, s.done])).toEqual([
      [45, 8, false],
      [45, 7, false],
    ])
    expect(requiredTestValue(active).entries.some((e) => 'rid' in e)).toBe(false)
    expect(navigated).toBe('/workout')
    expect(useStore.getState().S.workouts[0]).toEqual(saved)
    expect(useUI.getState().toastMsg).toMatch(/1 exercise no longer exists/)
  })

  it('asks for the weigh-in first when that is on', () => {
    const saved = workout()
    useStore.setState((s) => ({ S: { ...s.S, workouts: [saved], weighIn: true } }))
    const host = (workoutDetailSheet(saved), renderTop())
    interact(() => {
      requiredTestValue(button(host, 'Repeat today')).click()
    })
    expect(useStore.getState().S.active).toBeNull()
    expect(useUI.getState().sheets.length).toBe(1)
    expect(navigated).toBeNull()
  })

  it('is disabled while a workout is running', () => {
    const saved = workout()
    useStore.setState((s) => ({
      S: { ...s.S, workouts: [saved], active: { id: 'x', d: todayISO(), start: 1, entries: [] } },
    }))
    const host = (workoutDetailSheet(saved), renderTop())
    expect(requiredTestValue(button(host, 'Repeat today')).disabled).toBe(true)
  })
})
