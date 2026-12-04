// @vitest-environment happy-dom
import { beforeAll, expect, it, vi } from 'vite-plus/test'
import App from './App.tsx'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { nav } from './lib/nav.ts'
import { editCompletedSession } from './lib/session-edit.ts'
import { appLocationStore } from './router/location-store.ts'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { interact, interactAsync, mountRoot } from './test-mount.ts'
import { requiredTestValue } from './test-required.ts'

vi.mock('./lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/api.ts')>()),
  api: vi.fn(async () => ({})),
  beacon: vi.fn(),
}))
vi.mock('./shell/views.ts', () => ({
  VIEWS: { History: () => <h1>History</h1>, Workout: () => <h1>Workout</h1> },
  prefetchViews: () => {},
}))

beforeAll(() => loadSheets(), 20_000)

it('returns to the editor before opening the save prompt on browser Back', async () => {
  const original = useStore.getState()
  localStorage.setItem('gym_guest', '1')
  window.history.replaceState(null, '', '#/history?section=recent')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  const addressesOnSheetOpen: string[] = []
  const stop = useUI.subscribe((state, previous) => {
    if (state.sheets.length > previous.sheets.length) addressesOnSheetOpen.push(window.location.hash)
  })

  try {
    useStore.setState({
      ready: true,
      S: {
        ...structuredClone(DEF),
        workouts: [
          {
            id: 'w-old',
            d: '2026-09-10',
            start: 1,
            end: 2,
            name: 'Push',
            prs: [],
            entries: [{ id: 'bench', target: { mode: 'reps', reps: 8 }, sets: [{ w: 45, r: 8, done: true }] }],
          },
        ],
      },
    })
    await interactAsync(() => root.render(() => <App />))
    interact(() => {
      useStore.getState().update((state) => {
        editCompletedSession(state, 'w-old')
        requiredTestValue(requiredTestValue(state.active).entries[0].sets)[0].w = 50
      })
      nav('/workout')
    })

    await interactAsync(() => {
      window.history.back()
      return new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(addressesOnSheetOpen).toEqual(['#/workout'])
    expect(appLocationStore().getSnapshot().location.pathname).toBe('/workout')
    expect(host.querySelector('#app > .page')?.getAttribute('data-path')).toBe('/workout')
    expect(useStore.getState().S.active?.editingWorkoutId).toBe('w-old')

    const save = [...host.querySelectorAll<HTMLButtonElement>('#modal-root button')].find(
      (button) => button.textContent.trim() === 'Save changes',
    )
    expect(save).toBeDefined()
    await interactAsync(() => save?.click())
    expect(window.location.hash).toBe('#/history?section=recent')
    expect(useStore.getState().S.active).toBeNull()
    expect(useStore.getState().S.workouts[0].entries?.[0].sets?.[0].w).toBe(50)
    expect(useUI.getState().sheets).toHaveLength(0)
  } finally {
    interact(() => root.unmount())
    stop()
    useUI.getState().closeAll()
    useUI.getState().dismissToast()
    useStore.setState(original)
    localStorage.removeItem('gym_guest')
    host.remove()
  }
})
