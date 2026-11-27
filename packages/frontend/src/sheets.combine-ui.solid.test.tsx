/** @jsxImportSource @solidjs/web */
import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { workoutDetailSheet } from './sheets.tsx'
import { EXDB } from './lib/exercises.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const clone = (v: ProfileState) => JSON.parse(JSON.stringify(v))
const ids = EXDB.filter((e) => e.bp !== 'cardio')
  .slice(0, 4)
  .map((e) => e.id)
const mounted: TestRoot[] = []

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}


// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

// The Add routine sheet itself: components/sheets/AddRoutineToSession.solid.test.tsx.

describe('WorkoutDetail — per-routine grouping', () => {
  const combined = {
    id: 'w',
    d: '2026-09-06',
    start: 1,
    end: 2,
    name: 'Strength + Core',
    vol: 500,
    routineIds: ['strength', 'core'],
    prs: [],
    entries: [
      {
        id: ids[0],
        rid: 'strength',
        target: { reps: 5 },
        sets: [
          { w: 60, r: 5, done: true },
          { w: 60, r: 5, done: true },
        ],
      },
      { id: ids[1], rid: 'core', target: { reps: 12 }, sets: [{ w: 0, r: 12, done: true }] },
    ],
  }
  const legacy = {
    id: 'w2',
    d: '2026-09-06',
    start: 1,
    end: 2,
    name: 'Push',
    vol: 100,
    routineIds: ['strength'],
    prs: [],
    entries: [{ id: ids[0], target: { reps: 5 }, sets: [{ w: 100, r: 5, done: true }] }],
  }

  beforeEach(() => {
    const S = clone(useStore.getState().S)
    S.routines = [
      { id: 'strength', name: 'Strength', emoji: '🏋️', ex: [] },
      { id: 'core', name: 'Core', emoji: '🧘', ex: [] },
    ]
    useStore.setState({ S, user: null })
  })

  it('groups a combined workout into per-routine sections with a sets/volume subheader', () => {
    const host = (workoutDetailSheet(combined), renderTop())
    expect(host.textContent).toContain('Strength')
    expect(host.textContent).toContain('Core')
    expect(host.textContent).toMatch(/2 sets/)
    expect(host.textContent).toMatch(/1 sets|1 set/)
  })

  it('renders a legacy single-routine workout flat — no routine subheader', () => {
    const host = (workoutDetailSheet(legacy), renderTop())
    // the only routine name that could appear is the header <h3> (w.name = "Push"); there is
    // no "Strength" subheader row
    expect(host.querySelectorAll<HTMLElement>('.row.between').length).toBe(0)
  })
})
