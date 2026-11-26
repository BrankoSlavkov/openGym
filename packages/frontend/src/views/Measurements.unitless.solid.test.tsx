// @vitest-environment happy-dom
/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Measurements from './Measurements.solid.tsx'
import { measurementLogSheet } from './measurements/MeasurementLog.solid.tsx'
import { manageMeasurementsSheet } from './measurements/ManageMeasurements.solid.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { normalizeMeasurementsState } from '../lib/measurements.ts'
import { interact } from '../test-mount.ts'
import { renderMeasurements, topSheet, unmountMeasurements } from './measurements/measurements.test-util.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'

// #718 follow-up: a custom measurement can have no unit at all (a scale's visceral fat rating,
// a metabolic age).
const buttons = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLButtonElement>('button')]
const button = (host: HTMLDivElement, text: string) => buttons(host).find((el) => el.textContent.trim() === text)
const unitRows = (host: HTMLDivElement) =>
  buttons(host).filter((el) => el.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Measurement unit')
const field = (host: HTMLDivElement, name: string) =>
  [...host.querySelectorAll<HTMLElement>('.measure-field')].find(
    (el) => requiredTestValue(el.firstElementChild).textContent === name,
  )
const type = (input: Element | null, value: string) => interact(() => typeInto(input, value))
const install = (patch: Partial<import('../lib/domain-types.ts').AppState>) =>
  useStore.setState({
    S: normalizeMeasurementsState(Object.assign(structuredClone(DEF), { measurementEnabled: [] }, patch)),
    user: null,
  })
const visc = { id: 'visc', name: 'Visceral fat', unit: 'none' as const, enabled: true }

beforeEach(() => {
  useUI.setState({ sheets: [], toast: vi.fn() })
  install({})
})
afterEach(() => {
  unmountMeasurements()
})

describe('a custom measurement without a unit', () => {
  it('can be created as "No unit"', () => {
    manageMeasurementsSheet()
    const host = topSheet()
    interact(() => requiredTestValue(unitRows(host).at(-1)).click())
    const picker = topSheet()
    interact(() => requiredTestValue(button(picker, 'No unit')).click())
    type(host.querySelector<HTMLInputElement>('input[placeholder="Custom measurement"]'), 'Visceral fat')
    interact(() => requiredTestValue(button(host, 'Add')).click())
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
    interact(() => requiredTestValue(button(host, 'Save')).click())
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
    const host = renderMeasurements(() => <Measurements />)
    expect(requiredTestValue(host.querySelector<HTMLElement>('.big')).textContent.trim()).toBe('8')
    expect(host.textContent).toContain('-1 since previous')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.measure-preview b')).textContent.trim()).toBe('8')
  })
})
