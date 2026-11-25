// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import App from './App.tsx'
import { DEF, useStore, type StoreState } from './store/useStore.ts'
import { ok } from 'node:assert/strict'
import { useUI } from './store/useUI.ts'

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
globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
let host: HTMLElementTagNameMap['div']
let root: import('react-dom/client').Root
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
  root = createRoot(host)
})

afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useStore.setState(original)
  localStorage.clear()
})

// The owner, 2026-10-14: no extra bottom button to complete or finish during a workout (#563 is
// undone). The running workout has the whole screen again; Finish lives in its header.
it('a running workout has no tab bar and no bottom action; minimized, the tabs and Resume are back', async () => {
  await act(async () => root.render(<App />))
  expect(host.querySelector<HTMLElement>('#tabbar')).toBeNull()
  expect(document.body.classList.contains('no-tabbar')).toBe(true)
  const minimize = host.querySelector<HTMLButtonElement>('.whdr button[aria-label="Minimize"]')
  ok(minimize)
  await act(async () => minimize.click())
  expect(host.querySelectorAll<HTMLButtonElement>('#tabbar button')).toHaveLength(5)
  const resume = host.querySelector<HTMLElement>('#tabbar .start')
  ok(resume)
  expect(resume.getAttribute('aria-label')).toBe('Resume')
  await act(async () => resume.click())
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
    await act(async () => root.render(<App />))
    expect(host.querySelector<HTMLElement>('#tabbar')).toBeNull()
    expect(document.body.classList.contains('no-tabbar')).toBe(true)
  },
)
