import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #887: a cardio exercise logged by distance. The heading switches Speed and Distance, the row
// takes km (or miles), and the speed is worked out from the distance and the minutes.
import React, { act } from 'react'
import { createRoot, type Container } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore } from '../store/useStore.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const BIKE = '2138'
let root: import('react-dom/client').Root, container: HTMLElementTagNameMap['div']

function mount(settings = {}) {
  const S = { ...JSON.parse(JSON.stringify(DEF)), ...settings }
  S.active = {
    id: 'd',
    d: '2026-11-03',
    start: Date.now(),
    name: 'Cardio',
    bw: null,
    cur: 0,
    entries: [{ id: BIKE, target: { sets: 1, min: 30, speed: 8 }, sets: [{ min: 30, speed: 8, done: false }] }],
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
afterEach(() => {
  void act(() => root.unmount())
  container.remove()
})
const cellAt = (n: number) => requiredTestValue(container.querySelector<HTMLElement>('.setrow')).querySelectorAll<HTMLElement>('.stp')[n]
const type = (n: number, value: string) => {
  const input = cellAt(n).querySelector('input')
  act(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const row = () => requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0]

describe('cardio by distance (#887)', () => {
  it('switches the heading, shows speed × time, and works the speed out from a typed distance', () => {
    mount()
    const swap = () => container.querySelector<HTMLElement>('.sethead .hd-swap')
    expect(requiredTestValue(swap()).textContent).toBe('Speed (km/h)')
    void act(() => requiredTestValue(swap()).click())
    expect(useStore.getState().S.cardioBy).toEqual({ [BIKE]: 'distance' })
    expect(requiredTestValue(swap()).textContent).toBe('Distance (km)')
    expect(requiredTestValue(cellAt(1).querySelector('input')).value).toBe('4') // 8 km/h for 30 min
    type(1, '5')
    expect(row()).toMatchObject({ km: 5, speed: 10 })
    type(0, '25')
    expect(row()).toMatchObject({ min: 25, km: 5, speed: 12 })
    void act(() => requiredTestValue(swap()).click())
    expect(useStore.getState().S.cardioBy).toEqual({})
    expect(requiredTestValue(cellAt(1).querySelector('input')).value).toBe('12')
  })
  it('in miles for an mph profile, stored in km', () => {
    mount({ unit: 'lb', cardioBy: { [BIKE]: 'distance' } })
    expect(requiredTestValue(container.querySelector<HTMLElement>('.sethead .hd-swap')).textContent).toBe('Distance (mi)')
    type(1, '3.1')
    expect(row().km).toBeCloseTo(4.989, 3)
  })
})
