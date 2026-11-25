import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Measurements, { manageMeasurementsSheet, measurementLogSheet } from './Measurements.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { bindUI } from '../components/ui.tsx'
import { normalizeMeasurementsState } from '../lib/measurements.ts'

// #718 follow-up: a custom measurement can have no unit at all (a scale's visceral fat rating,
// a metabolic age).
const mounted: [Root, HTMLDivElement][] = []
function render(node: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push([root, host])
  act(() => root.render(node))
  return host
}
function topSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  return render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id)))
}
const buttons = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLButtonElement>('button')]
const button = (host: HTMLDivElement, text: string) => buttons(host).find((el) => el.textContent.trim() === text)
const unitRows = (host: HTMLDivElement) => buttons(host).filter((el) => el.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Measurement unit')
const field = (host: HTMLDivElement, name: string) =>
  [...host.querySelectorAll<HTMLElement>('.measure-field')].find((el) => requiredTestValue(el.firstElementChild).textContent === name)
const type = (input: HTMLInputElement|null, value: string) =>
  act(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
    ;requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
const install = (patch: Partial<import('../lib/domain-types.ts').AppState>) =>
  useStore.setState({
    S: normalizeMeasurementsState(Object.assign(structuredClone(DEF), { measurementEnabled: [] }, patch)),
    user: null,
  })
const visc = { id: 'visc', name: 'Visceral fat', unit: 'none' as const, enabled: true }

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  bindUI(useUI)
  useUI.setState({ sheets: [], toast: vi.fn() })
  install({})
})
afterEach(() => {
  act(() =>
    mounted.splice(0).forEach(([root, host]) => {
      root.unmount()
      host.remove()
    }),
  )
})

describe('a custom measurement without a unit', () => {
  it('can be created as "No unit"', () => {
    manageMeasurementsSheet()
    const host = topSheet()
    void act(() => requiredTestValue(unitRows(host).at(-1)).click())
    const picker = topSheet()
    void act(() => requiredTestValue(button(picker, 'No unit')).click())
    type(host.querySelector<HTMLInputElement>('input[placeholder="Custom measurement"]'), 'Visceral fat')
    void act(() => requiredTestValue(button(host, 'Add')).click())
    expect(useStore.getState().S.customMeasurements).toEqual([
      expect.objectContaining({ name: 'Visceral fat', unit: 'none' }),
    ])
  })

  it('logs a plain number, zero included, with nothing after it', () => {
    install({ unit: 'lb', customMeasurements: [visc] })
    measurementLogSheet()
    const host = topSheet()
    expect(requiredTestValue(requiredTestValue(field(host, 'Visceral fat')).querySelector('i')).textContent).toBe('')
    type(requiredTestValue(field(host, 'Visceral fat')).querySelector('input'), '0')
    void act(() => requiredTestValue(button(host, 'Save')).click())
    expect(requiredTestValue(useStore.getState().S.measurements[0].other)[0]).toMatchObject({ value: 0, unit: 'none' })
  })

  it('shows the number on its own on the page', () => {
    install({
      customMeasurements: [visc],
      measurements: [
        { d: '2026-10-01', t: 1, other: [{ id: 'visc', name: 'visc', value: 9, unit: 'none' }] },
        { d: '2026-10-02', t: 1, other: [{ id: 'visc', name: 'visc', value: 8, unit: 'none' }] },
      ],
    })
    const host = render(
      <TestRouter>
        <Measurements />
      </TestRouter>,
    )
    expect(requiredTestValue(host.querySelector<HTMLElement>('.big')).textContent.trim()).toBe('8')
    expect(host.textContent).toContain('-1 since previous')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.measure-preview b')).textContent.trim()).toBe('8')
  })
})
