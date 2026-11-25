import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Cardio speed in mph (Discord "miles per hour"): the set row shows, steps and takes typing in
// the profile's speed unit, and what it stores is always km/h.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore } from '../store/useStore.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const BIKE = '2138' // stationary bike, cardio
let root: import('react-dom/client').Root, container: HTMLElementTagNameMap['div']

function mount(settings = {}) {
  if (root) unmount()
  const S = { ...JSON.parse(JSON.stringify(DEF)), ...settings }
  S.active = {
    id: 'speed-test',
    d: '2026-09-23',
    start: Date.now(),
    routineId: null,
    name: 'Cardio',
    bw: null,
    cur: 0,
    entries: [{ id: BIKE, target: { sets: 1, min: 20, speed: 8 }, sets: [{ min: 20, speed: 8, done: false }] }],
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

// The speed column is the second stepper of the set row, after the minutes.
const speedCell = () => requiredTestValue(container.querySelector<HTMLElement>('.setrow')).querySelectorAll<HTMLElement>('.stp')[1]
const shown = () => requiredTestValue(speedCell().querySelector('input')).value
const header = () => requiredTestValue(container.querySelector<HTMLElement>('.sethead .r-sp')).textContent
const stored = () => requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].speed
const tap = (label: string) => act(() => requiredTestValue(speedCell().querySelector<HTMLButtonElement>(`button[aria-label*=": ${label}"]`)).click())
function type(value: string) {
  const input = speedCell().querySelector('input')
  act(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('cardio speed in the set row', () => {
  it('reads, steps and takes typing in mph for a profile in pounds, and stores km/h', () => {
    mount({ unit: 'lb' })
    expect(header()).toBe('Speed (mph)')
    expect(shown()).toBe('4.97') // 8 km/h
    // A tap is half a mile an hour, not half a kilometre.
    void tap('Increase')
    expect(stored()).toBe(8.8)
    expect(shown()).toBe('5.47')
    type('6')
    expect(stored()).toBe(9.66)
    type('6.5')
    expect(stored()).toBe(10.46)
    expect(shown()).toBe('6.5')
  })

  it('follows a chosen speed unit over the weight unit', () => {
    mount({ unit: 'kg', speedUnit: 'mph' })
    expect(header()).toBe('Speed (mph)')
    mount({ unit: 'lb', speedUnit: 'kmh' })
    expect(header()).toBe('Speed (km/h)')
    expect(shown()).toBe('8')
  })

  it('leaves a km/h profile exactly as it was', () => {
    mount()
    expect(header()).toBe('Speed (km/h)')
    expect(shown()).toBe('8')
    void tap('Increase')
    expect(stored()).toBe(8.5)
    type('10.25')
    expect(stored()).toBe(10.25)
  })
})

// The line under the exercise reads the past in the same unit as the row it sits over, whether
// it holds the last time or the best set (#173).
describe('the reference line in mph', () => {
  const past = {
    id: 'w0',
    d: '2026-09-20',
    start: Date.now() - 3 * 86400000,
    end: Date.now() - 3 * 86400000 + 1800000,
    name: 'Cardio',
    entries: [
      {
        id: BIKE,
        target: { mode: 'cardio', sets: 1, min: 20, speed: 16.09344 },
        sets: [{ min: 20, speed: 16.09344, done: true }],
      },
    ],
  }
  const refText = () => container.querySelector<HTMLElement>('.refline')?.textContent || ''

  it('shows last time and the best set in mph for a profile in pounds', () => {
    mount({ unit: 'lb', workouts: [past] })
    expect(refText()).toContain('20 min @ 10 mph')
    mount({ unit: 'lb', workouts: [past], logRef: 'best' })
    expect(refText()).toContain('20 min @ 10 mph')
  })
})
