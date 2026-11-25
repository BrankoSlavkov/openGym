import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Treadmill incline (Discord "Add incline level for treadmill"): a third column on the cardio
// rows that have a grade, stepped and typed in half percents up to 40, and stored on the set.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore } from '../store/useStore.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const TREADMILL = '2259' // walking on treadmill
const BIKE = '2138' // stationary bike, cardio
let root: import('react-dom/client').Root, container: HTMLElementTagNameMap['div']

function mount(id: string, sets: { min: number; speed: number; done: boolean }[]|{ min: number; speed: number; incline: number; done: boolean }[]|{ min: number; speed: number; level: number; done: boolean }[], more = {}) {
  if (root) unmount()
  const S = JSON.parse(JSON.stringify(DEF))
  S.active = {
    id: 'incline-test',
    d: '2026-10-09',
    start: Date.now(),
    routineId: null,
    name: 'Cardio',
    bw: null,
    cur: 0,
    ...more,
    entries: [{ id, target: { sets: 1, min: 20, speed: 5 }, sets }],
  }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  void act(() =>
    root.render(
      <TestRouter>
        <Workout />
      </TestRouter>,
    ),
  )
}
function unmount() {
  void act(() => root.unmount())
  container.remove()

}
afterEach(() => {
  if (root) unmount()
})

const cells = () => requiredTestValue(container.querySelector<HTMLElement>('.setrow')).querySelectorAll<HTMLElement>('.stp')
const inclineCell = () => container.querySelector<HTMLElement>('.setrow .stp.inc')
const stored = () => requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0]
const heads = () => [...container.querySelectorAll<HTMLElement>('.sethead span')].map((s) => s.textContent).filter((value) => !!value)
function type(input: HTMLInputElement|null, value: string) {
  act(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
    ;requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('the incline column', () => {
  it('sits after the speed on a treadmill, steps in half percents and stores on the set', () => {
    mount(TREADMILL, [{ min: 20, speed: 5, done: false }])
    expect(cells()).toHaveLength(3)
    expect(heads()).toEqual(['Duration (min)', 'Speed (km/h)', 'Incline (%)'])
    // No grade logged yet: the field is empty, not a 0 nobody typed.
    expect(requiredTestValue(requiredTestValue(inclineCell()).querySelector('input')).value).toBe('')
    expect('incline' in stored()).toBe(false)
    void act(() => requiredTestValue(requiredTestValue(inclineCell()).querySelector<HTMLButtonElement>('button[aria-label*=": Increase"]')).click())
    expect(stored().incline).toBe(0.5)
    type(requiredTestValue(inclineCell()).querySelector('input'), '12')
    expect(stored().incline).toBe(12)
    // A typo past what any treadmill does lands on the top, never on a grade nobody can walk.
    type(requiredTestValue(inclineCell()).querySelector('input'), '60')
    expect(stored().incline).toBe(40)
    void act(() => requiredTestValue(requiredTestValue(inclineCell()).querySelector<HTMLButtonElement>('button[aria-label*=": Increase"]')).click())
    expect(stored().incline).toBe(40)
    // Cleared, the key goes, and the set is a flat one again.
    type(requiredTestValue(inclineCell()).querySelector('input'), '')
    expect('incline' in stored()).toBe(false)
  })

  // Since 1.4.5 a bike's third column is its resistance level (Discord 11-05), not a grade.
  it('gives a bike its level instead, unless its rows already carry a grade', () => {
    mount(BIKE, [{ min: 20, speed: 25, done: false }])
    expect(cells()).toHaveLength(3)
    expect(requiredTestValue(container.querySelector<HTMLElement>('.sethead')).textContent).toContain('Level')
    expect(requiredTestValue(container.querySelector<HTMLElement>('.sethead')).textContent).not.toContain('Incline')
    void act(() => requiredTestValue(requiredTestValue(inclineCell()).querySelector<HTMLButtonElement>('button[aria-label^="Increase"], button:last-child')).click())
    expect(stored().level).toBe(1)
    mount(BIKE, [{ min: 20, speed: 25, incline: 3, done: false }])
    expect(requiredTestValue(requiredTestValue(inclineCell()).querySelector('input')).value).toBe('3')
    expect(requiredTestValue(container.querySelector<HTMLElement>('.sethead')).textContent).toContain('Incline')
  })

  it('copies the level onto a set added below', () => {
    mount(BIKE, [{ min: 20, speed: 25, level: 9, done: true }])
    const add = [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => /Add set/.test(b.textContent))
    void act(() => requiredTestValue(add).click())
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1]).toMatchObject({ min: 20, speed: 25, level: 9, done: false })
  })

  it('copies the grade onto a set added below', () => {
    mount(TREADMILL, [{ min: 20, speed: 5, incline: 8, done: true }])
    const add = [...container.querySelectorAll<HTMLButtonElement>('button')].find((b) => /Add set/.test(b.textContent))
    void act(() => requiredTestValue(add).click())
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1]).toMatchObject({
      min: 20,
      speed: 5,
      incline: 8,
      done: false,
    })
  })

  it('has its own stepper in the focus view', () => {
    mount(TREADMILL, [{ min: 20, speed: 5, incline: 4, done: false }], { workoutView: 'focus' })
    const inc = container.querySelector<HTMLButtonElement>('button[aria-label="Increase incline"]')
    expect(inc).not.toBe(null)
    void act(() => requiredTestValue(inc).click())
    expect(stored().incline).toBe(4.5)
    mount(BIKE, [{ min: 20, speed: 25, done: false }], { workoutView: 'focus' })
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="Increase incline"]')).toBe(null)
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="Increase level"]')).not.toBe(null)
  })
})
