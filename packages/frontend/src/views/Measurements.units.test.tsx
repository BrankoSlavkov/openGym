import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Measurements, { manageMeasurementsSheet, measurementLogSheet } from './Measurements.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { bindUI } from '../components/ui.tsx'
import { normalizeMeasurementsState } from '../lib/measurements.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: [TestRoot, HTMLDivElement][] = []
function render(node: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(node))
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
const type = (input: Element|null, value: string) =>
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
const install = (patch: Partial<import('../lib/domain-types.ts').AppState>) =>
  useStore.setState({
    S: normalizeMeasurementsState(Object.assign(structuredClone(DEF), { measurementEnabled: [] }, patch)),
    user: null,
  })
const custom = (id: string, unit: import('../lib/domain-types.ts').CustomMeasurement['unit'], enabled = true) => ({ id, name: id, unit, enabled })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-20T12:00:00Z') })
  bindUI(useUI)
  useUI.setState({ sheets: [], toast: vi.fn() })
  install({})
})
afterEach(() => {
  interact(() =>
    mounted.splice(0).forEach(([root, host]) => {
      root.unmount()
      host.remove()
    }),
  )
  vi.useRealTimers()
})

describe('custom measurement units in the app (#699)', () => {
  it.each(['%', 'kg', 'lb', 'cm', 'in'])('creates a custom field with unit %s', (unit) => {
    manageMeasurementsSheet()
    const host = topSheet()
    void interact(() => requiredTestValue(unitRows(host).at(-1)).click())
    const picker = topSheet()
    void interact(() => requiredTestValue(button(picker, unit)).click())
    type(host.querySelector<HTMLInputElement>('input[placeholder="Custom measurement"]'), 'Muscle mass')
    void interact(() => requiredTestValue(button(host, 'Add')).click())
    expect(useStore.getState().S.customMeasurements).toEqual([
      expect.objectContaining({ name: 'Muscle mass', unit, enabled: true }),
    ])
  })

  it('logs percentages, masses and legacy lengths with the right units on a pounds profile', () => {
    install({
      unit: 'lb',
      customMeasurements: [custom('Muscle ratio', '%'), custom('Lean mass', 'kg'), custom('Knee', undefined)],
    })
    measurementLogSheet()
    const host = topSheet()
    expect(requiredTestValue(requiredTestValue(field(host, 'Muscle ratio')).querySelector('i')).textContent).toBe('%')
    expect(requiredTestValue(requiredTestValue(field(host, 'Lean mass')).querySelector('i')).textContent).toBe('kg')
    expect(requiredTestValue(requiredTestValue(field(host, 'Knee')).querySelector('i')).textContent).toBe('in')
    type(requiredTestValue(field(host, 'Muscle ratio')).querySelector('input'), '40.5')
    type(requiredTestValue(field(host, 'Lean mass')).querySelector('input'), '60')
    type(requiredTestValue(field(host, 'Knee')).querySelector('input'), '15')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(useStore.getState().S.measurements[0].other).toEqual([
      { id: 'Muscle ratio', name: 'Muscle ratio', value: 40.5, unit: '%' },
      { id: 'Lean mass', name: 'Lean mass', value: 60, unit: 'kg' },
      { id: 'Knee', name: 'Knee', value: 38.1 },
    ])
  })

  it('edits a disabled percent field without converting it to a circumference', () => {
    install({
      unit: 'lb',
      customMeasurements: [custom('Muscle ratio', '%', false)],
      measurements: [{ d: '2026-10-01', t: 1, other: [{ id: 'Muscle ratio', name: 'Muscle ratio', value: 40.5 }] }],
    })
    measurementLogSheet('2026-10-01')
    const host = topSheet()
    const input = requiredTestValue(field(host, 'Muscle ratio')).querySelector('input')
    expect(requiredTestValue(input).value).toBe('40.5')
    type(input, '42')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(requiredTestValue(useStore.getState().S.measurements[0].other)[0]).toMatchObject({ value: 42, unit: '%' })
  })

  it('shows the same percent value, delta and history after changing the profile to pounds', () => {
    install({
      customMeasurements: [custom('Muscle ratio', '%')],
      measurements: [
        { d: '2026-10-01', t: 1, other: [{ id: 'Muscle ratio', name: 'Muscle ratio', value: 40 }] },
        { d: '2026-10-02', t: 1, other: [{ id: 'Muscle ratio', name: 'Muscle ratio', value: 40.5 }] },
      ],
    })
    const host = render(
      <TestRouter>
        <Measurements />
      </TestRouter>,
    )
    expect(requiredTestValue(host.querySelector<HTMLElement>('.big')).textContent).toBe('40.5 %')
    expect(host.textContent).toContain('+0.5 % since previous')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.measure-preview b')).textContent).toBe('40.5 %')
    expect(host.querySelector('.chart svg')).toBeTruthy()
    interact(() => useStore.setState((s) => ({ S: legacyProfileFixture({ ...requiredTestValue(s.S), unit: 'lb' }) })))
    expect(requiredTestValue(host.querySelector<HTMLElement>('.big')).textContent).toBe('40.5 %')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.measure-preview b')).textContent).toBe('40.5 %')
  })

  it('rejects a percentage above 100 without writing, and accepts zero', () => {
    install({ customMeasurements: [custom('Muscle ratio', '%')] })
    measurementLogSheet()
    const host = topSheet()
    type(requiredTestValue(field(host, 'Muscle ratio')).querySelector('input'), '101')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(useStore.getState().S.measurements).toEqual([])
    expect(useUI.getState().toast).toHaveBeenCalledWith('Muscle ratio must be between 0 and 100%.')
    type(requiredTestValue(field(host, 'Muscle ratio')).querySelector('input'), '0')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(requiredTestValue(useStore.getState().S.measurements[0].other)[0]).toMatchObject({ value: 0, unit: '%' })
  })

  it('offers only cm/in for a field with legacy length history, keeping canonical values unchanged', () => {
    install({
      customMeasurements: [custom('Knee', undefined)],
      measurements: [{ d: '2026-10-01', t: 1, other: [{ id: 'Knee', name: 'Knee', value: 38.1 }] }],
    })
    manageMeasurementsSheet()
    const host = topSheet()
    void interact(() => unitRows(host)[0].click())
    const picker = topSheet()
    expect(button(picker, '%')).toBeUndefined()
    expect(button(picker, 'kg')).toBeUndefined()
    void interact(() => requiredTestValue(button(picker, 'in')).click())
    expect(useStore.getState().S.customMeasurements[0].unit).toBe('in')
    expect(requiredTestValue(useStore.getState().S.measurements[0].other)[0].value).toBe(38.1)
  })
})

// #932: on a pounds profile the lengths could only ever read in inches; the one unit picker in the
// sheet was the next custom field's, and it forgot the pick on every reopen.
describe('lengths in cm on a pounds profile (#932)', () => {
  const lengthRow = (host: HTMLDivElement) => buttons(host).find((el) => el.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Lengths in')
  it('a pick sticks, and the log form, the new-field default and the stored cm follow it', () => {
    install({ unit: 'lb', measurementEnabled: ['waist'] })
    manageMeasurementsSheet()
    let host = topSheet()
    expect(requiredTestValue(requiredTestValue(lengthRow(host)).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('in')
    void interact(() => requiredTestValue(lengthRow(host)).click())
    const picker = topSheet()
    void interact(() => requiredTestValue(button(picker, 'cm')).click())
    expect(useStore.getState().S.measureUnit).toBe('cm')
    expect(useStore.getState().S.unit).toBe('lb')
    void interact(() => requiredTestValue(button(host, 'Done')).click())
    // Reopened: still cm, and so is the next custom field's unit.
    manageMeasurementsSheet()
    host = topSheet()
    expect(requiredTestValue(requiredTestValue(lengthRow(host)).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('cm')
    expect(requiredTestValue(requiredTestValue(unitRows(host).at(-1)).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('cm')
    measurementLogSheet()
    const log = topSheet()
    expect(requiredTestValue(requiredTestValue(field(log, 'Waist')).querySelector('i')).textContent).toBe('cm')
    type(requiredTestValue(field(log, 'Waist')).querySelector('input'), '80')
    void interact(() => requiredTestValue(button(log, 'Save')).click())
    expect(useStore.getState().S.measurements[0].waist).toBe(80)
  })

  it('a custom field can be deleted, with its readings', () => {
    install({
      customMeasurements: [custom('Knee', 'cm'), custom('Neck', 'cm')],
      measurements: [
        {
          d: '2026-10-19',
          t: 1,
          other: [
            { id: 'Knee', name: 'Knee', value: 40, unit: 'cm' },
            { id: 'Neck', name: 'Neck', value: 38, unit: 'cm' },
          ],
        },
      ],
    })
    manageMeasurementsSheet()
    const host = topSheet()
    void interact(() =>
      requiredTestValue(buttons(host)
        .find((b) => b.getAttribute('aria-label') === 'Remove “Knee”'))
        .click(),
    )
    const confirm = topSheet()
    void interact(() => requiredTestValue(button(confirm, 'Delete')).click())
    const S = useStore.getState().S
    expect(S.customMeasurements.map((c) => c.id)).toEqual(['Neck'])
    expect(requiredTestValue(S.measurements[0].other).map((o) => o.id)).toEqual(['Neck'])
  })

  // #1009: two fields for one thing, or a typo in the name.
  it('a custom field can be renamed and keeps its readings, but not to a name already taken', () => {
    install({
      customMeasurements: [custom('Knee', 'cm'), custom('Neck', 'cm')],
      measurements: [{ d: '2026-10-19', t: 1, other: [{ id: 'Knee', name: 'Knee', value: 40, unit: 'cm' }] }],
    })
    manageMeasurementsSheet()
    const host = topSheet()
    void interact(() =>
      requiredTestValue(buttons(host)
        .find((b) => b.getAttribute('aria-label') === 'Rename “Knee”'))
        .click(),
    )
    let input = host.querySelector<HTMLInputElement>('input[aria-label="Rename “Knee”"]')
    type(input, 'Neck')
    interact(() => {
      requiredTestValue(input).dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    expect(useStore.getState().S.customMeasurements.map((c) => c.name)).toEqual(['Knee', 'Neck'])
    void interact(() =>
      requiredTestValue(buttons(host)
        .find((b) => b.getAttribute('aria-label') === 'Rename “Knee”'))
        .click(),
    )
    input = host.querySelector<HTMLInputElement>('input[aria-label="Rename “Knee”"]')
    type(input, '  Left knee ')
    interact(() => {
      requiredTestValue(input).dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    const S = useStore.getState().S
    expect(S.customMeasurements.map((c) => [c.id, c.name])).toEqual([
      ['Knee', 'Left knee'],
      ['Neck', 'Neck'],
    ])
    expect(requiredTestValue(S.measurements[0].other).find((o) => o.id === 'Knee')).toMatchObject({ value: 40, unit: 'cm' })
    expect(host.textContent).toContain('Left knee')
  })

  // QA 1.4.5: the old name came back when a renamed field was switched off and an old check-in
  // was opened to correct it (its readings carry the name they were logged under).
  it('an old check-in opened for editing shows a renamed field under its new name, also once it is switched off', () => {
    install({
      customMeasurements: [custom('Knee', 'cm')],
      measurements: [{ d: '2026-10-19', t: 1, other: [{ id: 'Knee', name: 'Knee', value: 40, unit: 'cm' }] }],
    })
    useStore.getState().update((S) => {
      S.customMeasurements[0].name = 'Left knee'
      S.customMeasurements[0].enabled = false
    })
    measurementLogSheet('2026-10-19')
    const log = topSheet()
    expect(field(log, 'Left knee')).toBeTruthy()
    expect(field(log, 'Knee')).toBeFalsy()
  })
})
