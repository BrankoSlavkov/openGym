import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// A note on one set: set menu → Note writes it on the row, a quiet line under the row shows it,
// and a tap on that line edits it.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
  restOver: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))
const BENCH = '0025'
const mounted: import('react-dom/client').Root[] = []
let root: import('react-dom/client').Root | null, container: HTMLElementTagNameMap['div'] | null
beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null })
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((r: import('react-dom/client').Root) => r.unmount())
  })
  if (root) void act(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})
function mount(sets: { w: number; r: number; done: boolean }[]|{ w: number; r: number; done: boolean; note: string }[]) {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', workoutView: 'list' })
  S.active = {
    id: 'a',
    d: '2026-10-09',
    start: Date.now(),
    routineId: null,
    name: 'Push',
    bw: null,
    cur: 0,
    workoutView: 'list',
    entries: [{ id: BENCH, target: { mode: 'reps', sets: 2, reps: 8 }, sets }],
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  void act(() =>
    requiredTestValue(root).render(
      <TestRouter>
        <Workout />
      </TestRouter>,
    ),
  )
}
const renderTop = () => {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const r = createRoot(host)
  mounted.push(r)
  act(() => r.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const typeInto = (input: HTMLTextAreaElement|null, v: string) =>
  act(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, v)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })

describe('a note on one set', () => {
  it('is written from the set menu and shown under its row', () => {
    mount([
      { w: 80, r: 8, done: true },
      { w: 80, r: 8, done: false },
    ])
    expect(requiredTestValue(container).querySelector<HTMLElement>('.setnote-line')).toBeNull()
    void act(() => requiredTestValue(container).querySelectorAll<HTMLElement>('.setrow .n')[1].click())
    const menu = renderTop()
    const item = [...menu.querySelectorAll<HTMLElement>('button, [role="button"], .menu-item')].find((el) =>
      el.textContent.includes('A word about this set'),
    )
    void act(() => requiredTestValue(item).click())
    const sheet = renderTop()
    typeInto(sheet.querySelector('textarea'), 'grip slipped')
    act(() => requiredTestValue([...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Save')).click())
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1].note).toBe('grip slipped')
    expect(requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.setnote-line')).textContent).toBe('grip slipped')
  })
  it('an empty note removes it', () => {
    mount([{ w: 80, r: 8, done: true, note: 'old' }])
    void act(() => requiredTestValue(requiredTestValue(container).querySelector<HTMLElement>('.setnote-line')).click())
    const sheet = renderTop()
    act(() => requiredTestValue([...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === 'Remove note')).click())
    expect('note' in requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0]).toBe(false)
  })
})
