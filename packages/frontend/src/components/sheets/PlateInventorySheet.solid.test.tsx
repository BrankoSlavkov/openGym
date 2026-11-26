// @vitest-environment happy-dom
// The plate inventory sheet (Solid since B3) writes S.plates the way lib/plates.ts reads it: a
// unit's plate list is stamped with the time it was set, the way back to the standard set included,
// so the last change wins a sync (lib/sync-merge.ts). Moved from sheets.plates.test.tsx.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { requiredTestValue } from '../../test-required.ts'
import { useStore, DEF } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { plateInventorySheet } from './PlateInventorySheet.solid.tsx'
import { mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const button = (host: ParentNode | null, text: string) =>
  [...requiredTestValue(host).querySelectorAll('button')].find((b) => b.textContent.trim() === text)
// A labelled Stepper is .stp-w > .stp-l (label) + .stp (Decrease, value input, Increase).
const stepperOf = (host: ParentNode | null, label: string) =>
  [...requiredTestValue(host).querySelectorAll<HTMLElement>('.stp-w')].find(
    (el) => el.querySelector<HTMLElement>('.stp-l')?.textContent.trim() === label,
  )
const valueOf = (st: HTMLElement | undefined) => requiredTestValue(requiredTestValue(st).querySelector('input')).value
const dec = (st: HTMLElement | undefined) =>
  requiredTestValue(st).querySelector<HTMLElement>('[aria-label*=": Decrease"]')
const inc = (st: HTMLElement | undefined) =>
  requiredTestValue(st).querySelector<HTMLElement>('[aria-label*=": Increase"]')

describe('plate inventory sheet', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'lb' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => unmountAll(mounted))

  it('lists every lb size with the standard count; the first edit copies the set and changes one count', () => {
    interact(() => plateInventorySheet())
    const host = mountTopSheet(mounted)
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Plates')
    for (const w of ['45 lb', '35 lb', '25 lb', '15 lb', '10 lb', '5 lb', '2.5 lb', '1.25 lb'])
      expect(stepperOf(host, w), w).toBeTruthy()
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('6')
    expect(valueOf(stepperOf(host, '15 lb'))).toBe('0') // not in the standard set
    expect(requiredTestValue(stepperOf(host, '45 lb')).textContent).toContain('pairs')
    expect(S().plates).toEqual({})
    for (let i = 0; i < 5; i++) interact(() => requiredTestValue(dec(stepperOf(host, '45 lb'))).click())
    expect(requiredTestValue(S().plates.lb)[45]).toBe(1)
    expect(requiredTestValue(S().plates.lb)[35]).toBe(6) // the rest of the standard set came along
    expect(requiredTestValue(S().plates.lb)[15]).toBeUndefined()
    expect(requiredTestValue(S().plates.lb)._ts).toEqual(expect.any(Number))
    interact(() => requiredTestValue(inc(stepperOf(host, '15 lb'))).click())
    expect(requiredTestValue(S().plates.lb)[15]).toBe(1)
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('1')
    expect(S().plates.kg).toBeUndefined() // the other unit is untouched
    expect(host.textContent).toContain('Your own list for lb.')
  })

  it("takes a size of the gym's own and takes it out again (#886)", () => {
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    interact(() => plateInventorySheet())
    const host = mountTopSheet(mounted)
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Another size (kg)"]')
    interact(() => {
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
      requiredTestValue(set).call(input, '3')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    interact(() => requiredTestValue(button(host, 'Add')).click())
    expect(requiredTestValue(S().plates.kg)[3]).toBe(6)
    expect(valueOf(stepperOf(host, '3 kg'))).toBe('6')
    expect(host.querySelector<HTMLElement>('[aria-label="Remove 20 kg"]')).toBeNull() // a usual size is counted down, not removed
    interact(() => requiredTestValue(host.querySelector<HTMLElement>('[aria-label="Remove 3 kg"]')).click())
    expect(requiredTestValue(S().plates.kg)[3]).toBeUndefined()
    expect(stepperOf(host, '3 kg')).toBeUndefined()
  })

  it('"Back to the standard set" empties the unit\'s own list, stamped', () => {
    useStore.setState((s) => ({ S: { ...s.S, plates: { lb: { 45: 1, _ts: 5 }, kg: { 20: 2 } } } }))
    interact(() => plateInventorySheet())
    const host = mountTopSheet(mounted)
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('1')
    interact(() => requiredTestValue(button(host, 'Back to the standard set')).click())
    // A list with no sizes, not a deleted unit: the reset has to win a sync against the other
    // device's older list rather than get it back.
    expect(S().plates).toEqual({ lb: { _ts: expect.any(Number) }, kg: { 20: 2 } })
    expect(requiredTestValue(S().plates.lb)._ts).toBeGreaterThan(5)
    expect(button(host, 'Back to the standard set')).toBeUndefined()
    expect(valueOf(stepperOf(host, '45 lb'))).toBe('6')
    expect(host.textContent).toContain('The standard set, plenty of each')
    // …and the next change starts from the standard set again.
    interact(() => requiredTestValue(dec(stepperOf(host, '45 lb'))).click())
    expect(requiredTestValue(S().plates.lb)[45]).toBe(5)
    expect(requiredTestValue(S().plates.lb)[35]).toBe(6)
  })
})
