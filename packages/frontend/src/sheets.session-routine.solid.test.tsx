/** @jsxImportSource @solidjs/web */
import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { workoutDetailSheet } from './sheets.tsx'
import { setNav } from './lib/nav.ts'
import { workoutOption } from './lib/workout-options.test-util.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []
const workout = () => ({
  id: 'w-routine',
  d: '2026-09-10',
  start: 1,
  end: 2,
  name: 'Push',
  prs: [],
  entries: [
    {
      id: 'bench',
      target: { mode: 'reps', reps: 5, weight: 40, side: true, sg: 'source' },
      sets: [
        { phase: 'warmup', w: 20, r: 5 },
        { w: 45, r: 8, done: true },
      ],
    },
    { id: 'row', target: { mode: 'reps', reps: 8, weight: 30, sg: 'source' }, sets: [{ w: 35, r: 9, done: true }] },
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


// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSolidSheets())
describe('WorkoutDetail — save as routine', () => {
  let navigated: string|number|null

  beforeEach(() => {
    navigated = null
    setNav((to) => {
      navigated = to
    })
    useUI.setState({ sheets: [], toastMsg: '' })
    useStore.setState((s) => ({ S: { ...s.S, workouts: [], routines: [], active: null } }))
    document.body.innerHTML = ''
  })

  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('requires an explicit confirmation, then creates a flat routine and keeps history unchanged', () => {
    const saved = workout()
    useStore.setState((s) => ({ S: { ...s.S, workouts: [saved] } }))
    const host = (workoutDetailSheet(saved), renderTop())
    expect(workoutOption(host, 'Save as routine')).toBeTruthy()

    const option = workoutOption(host, 'Save as routine')

    interact(() => {
      requiredTestValue(option).click()
    })
    const confirm = renderTop()
    expect(confirm.textContent).toContain('Create an independent routine')
    expect(useStore.getState().S.routines).toHaveLength(0)

    interact(() => {
      requiredTestValue(button(confirm, 'Save')).click()
    })
    const routine = useStore.getState().S.routines[0]
    expect(routine).toMatchObject({ name: 'Push' })
    expect(routine.ex.map((e) => e.id)).toEqual(['bench', 'row'])
    expect(routine.ex[0].side).toBe(true)
    expect(routine.ex[0].warmupSets).toBe(1)
    expect(useStore.getState().S.workouts[0]).toEqual(saved)
    expect(navigated).toBe('/plan/r/' + routine.id)
  })
})
