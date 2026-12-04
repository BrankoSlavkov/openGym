// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import App from './App.tsx'
import { DEF, useStore, type StoreState } from './store/useStore.ts'
import { ok } from 'node:assert/strict'
import { useUI } from './store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from './test-mount.ts'

vi.mock('./lib/sound.ts', () => ({
  setPlayOnSilent: vi.fn(),
  setVibrate: vi.fn(),
  setAlarmBuzzer: vi.fn(),
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('./lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./lib/api.ts')>()),
  api: vi.fn(() => Promise.resolve({})),
  beacon: vi.fn(),
}))
let host: HTMLElementTagNameMap['div']
let root: TestRoot
let original: StoreState

beforeEach(() => {
  original = useStore.getState()
  localStorage.setItem('gym_guest', '1')
  window.location.hash = '#/workout'
  window.scrollTo = vi.fn()
  const S = structuredClone(DEF)
  S.sound = false
  S.active = {
    id: 'test',
    name: 'Test',
    start: Date.now(),
    cur: 0,
    entries: [
      {
        id: '1001',
        target: { mode: 'reps' },
        sets: [
          { w: 10, r: 5, done: false },
          { w: 10, r: 5, done: false },
        ],
      },
    ],
  }
  useStore.setState({ S, user: null, ready: true, boot: vi.fn() })
  useUI.setState({ sheets: [], work: null, timer: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})

afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useStore.setState(original)
  localStorage.clear()
})

// The owner, 2026-10-14: no extra bottom button to complete or finish during a workout (#563 is
// undone). The running workout has the whole screen again; Finish lives in its header.
it('a running workout has no tab bar and no bottom action; minimized, the tabs and Resume are back', async () => {
  await interactAsync(async () => root.render(() => <App />))
  // The workout is a lazy Solid chunk (migration-plan.md, E3b): wait for its header to be drawn.
  await vi.waitFor(async () => {
    await interactAsync(() => {})
    ok(host.querySelector('.whdr'))
  })
  expect(host.querySelector<HTMLElement>('#tabbar')).toBeNull()
  expect(document.body.classList.contains('no-tabbar')).toBe(true)
  const removeClass = vi.spyOn(document.body.classList, 'remove')
  try {
    await interactAsync(async () => useStore.setState(({ S }) => ({ S: { ...S, _ts: Date.now() } })))
    expect(removeClass).not.toHaveBeenCalledWith('no-tabbar')
  } finally {
    removeClass.mockRestore()
  }
  const minimize = host.querySelector<HTMLButtonElement>('.whdr button[aria-label="Minimize"]')
  ok(minimize)
  await interactAsync(async () => minimize.click())
  expect(host.querySelectorAll<HTMLButtonElement>('#tabbar button')).toHaveLength(5)
  const resume = host.querySelector<HTMLElement>('#tabbar .start')
  ok(resume)
  expect(resume.getAttribute('aria-label')).toBe('Resume')
  await interactAsync(async () => resume.click())
  expect(host.querySelector<HTMLElement>('#tabbar')).toBeNull()
  expect(useStore.getState().S.active?.entries[0].sets?.map((s) => s.done)).toEqual([false, false])
})

it.each([{ editingWorkoutId: 'saved' }, { backfill: true }])(
  'past workouts have no tab bar either: %j',
  async (flags) => {
    useStore.getState().update((s) => {
      ok(s.active)
      Object.assign(s.active, flags)
    }, false)
    await interactAsync(async () => root.render(() => <App />))
    expect(host.querySelector<HTMLElement>('#tabbar')).toBeNull()
    expect(document.body.classList.contains('no-tabbar')).toBe(true)
  },
)
