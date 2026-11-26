import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// An exercise's own weight unit (#657) on its settings sheet: the "Weight unit" row writes the
// stamped pin, the sheet shows and edits the slot in that unit, and saves it in the profile's.
import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore, DEF } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exConfigSheet, barWeightSheet, dumbbellInventorySheet, loadSolidSheets } from './sheets.tsx'
import { withExUnit } from './lib/ex-unit.ts'
import { bindUI } from './components/ui.tsx'
import { EXIDX } from './lib/exercises.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

// The Solid sheets load on first use; loaded ahead, they open in the same tick.
beforeAll(() => loadSolidSheets())

const BENCH = '0025' // barbell bench press

const mounted: TestRoot[] = []
function mountTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const S = () => useStore.getState().S
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const stepper = (host: HTMLDivElement, label: string) =>
  [...host.querySelectorAll<HTMLElement>('.stp-w')].find((w) => w.querySelector<HTMLElement>('.stp-l')?.textContent === label)
const valueOf = (host: HTMLDivElement, label: string) => requiredTestValue(stepper(host, label)?.querySelector('input')).value
const tap = (host: HTMLDivElement, label: string, dir: number) => interact(() => requiredTestValue(stepper(host, label)).querySelectorAll('button')[dir > 0 ? 1 : 0].click())
const pickUnit = (host: HTMLDivElement, label: string|undefined) => {
  void interact(() =>
    requiredTestValue([...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Weight unit')).click(),
  )
  const picker = mountTopSheet()
  void interact(() =>
    requiredTestValue([...picker.querySelectorAll<HTMLButtonElement>('button.lrow')]
      .find((el) => el.querySelector<HTMLElement>('.lrow-t')?.textContent === label))
      .click(),
  )
}

const slot = { sets: 3, reps: 5, mode: 'reps', weight: 61.235 }

describe('the exercise’s weight unit', () => {
  beforeEach(() => {
    bindUI(useUI)
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('the exercise used here is what the test assumes', () => {
    expect(EXIDX[BENCH].eq).toBe('barbell')
  })

  it('a pinned slot shows and steps in lb, and saving untouched keeps the stored kg', () => {
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, BENCH, 'lb', 1) } })
    const onSave = vi.fn()
    void interact(() => exConfigSheet(EXIDX[BENCH], slot, onSave))
    const host = mountTopSheet()
    expect(valueOf(host, 'Weight (lb)')).toBe('135')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0].weight).toBe(61.235)
  })

  it('a step in lb is saved as the exact kg', () => {
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, BENCH, 'lb', 1) } })
    const onSave = vi.fn()
    void interact(() => exConfigSheet(EXIDX[BENCH], slot, onSave))
    const host = mountTopSheet()
    // The weight stepper on this sheet steps 2.5 in the unit on screen.
    void tap(host, 'Weight (lb)', 1)
    void tap(host, 'Weight (lb)', 1)
    expect(valueOf(host, 'Weight (lb)')).toBe('140')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0].weight).toBe(63.5029)
  })

  it('the row pins the exercise, stamped, and the open sheet converts what it holds', () => {
    const onSave = vi.fn()
    void interact(() => exConfigSheet(EXIDX[BENCH], { ...slot, weight: 20.4117 }, onSave))
    const host = mountTopSheet()
    // Stored to four places, shown clean in the profile's own unit.
    expect(valueOf(host, 'Weight (kg)')).toBe('20.41')
    pickUnit(host, 'lb')
    expect(S().exUnit[BENCH]).toEqual({ unit: 'lb', _ts: expect.any(Number) })
    expect(valueOf(host, 'Weight (lb)')).toBe('45')
    // Back to the profile and to lb again: the same number, no drift.
    pickUnit(host, 'Profile default (kg)')
    expect(S().exUnit[BENCH].unit).toBe(null)
    pickUnit(host, 'lb')
    expect(valueOf(host, 'Weight (lb)')).toBe('45')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0].weight).toBe(20.4117)
  })

  it('the bar of a pinned barbell is the 45 lb one, and one of its own is stored in kg', () => {
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, BENCH, 'lb', 1) } })
    void interact(() => barWeightSheet(BENCH, { id: BENCH }))
    const host = mountTopSheet()
    expect(valueOf(host, 'Bar (lb)')).toBe('45')
    void interact(() => requiredTestValue(button(host, '35 lb')).click())
    expect(S().barWeights[BENCH]).toBe(15.8757)
    expect(valueOf(host, 'Bar (lb)')).toBe('35')
  })

  it('the dumbbell list offers the other unit only while an exercise uses it, and edits that list', () => {
    void interact(() => dumbbellInventorySheet())
    let host = mountTopSheet()
    expect(host.querySelector<HTMLElement>('.seg-inline')).toBeNull()
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, '0294', 'lb', 1) } })
    void interact(() => dumbbellInventorySheet())
    host = mountTopSheet()
    void interact(() => requiredTestValue(button(host, 'lb')).click())
    void interact(() => requiredTestValue(button(host, 'Fill in 5 to 100 lb, every 5')).click())
    expect(requiredTestValue(requiredTestValue(S().dumbbells.lb).weights)[0]).toBe(5)
    expect(S().dumbbells.kg).toBeUndefined()
  })

  it('after unpinning, the field shows 20.41 and an untouched save keeps the exact 20.4117', () => {
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, BENCH, null, 2) } })
    const onSave = vi.fn()
    void interact(() => exConfigSheet(EXIDX[BENCH], { ...slot, weight: 20.4117 }, onSave))
    const host = mountTopSheet()
    expect(valueOf(host, 'Weight (kg)')).toBe('20.41')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0].weight).toBe(20.4117)
  })

  it('after a CSV round trip (20.41 kg), a lb-pinned slot shows 45, keeps 20.41 untouched and steps from 45', () => {
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, BENCH, 'lb', 1) } })
    const onSave = vi.fn()
    void interact(() => exConfigSheet(EXIDX[BENCH], { ...slot, weight: 20.41 }, onSave))
    const host = mountTopSheet()
    expect(valueOf(host, 'Weight (lb)')).toBe('45')
    void interact(() => requiredTestValue(button(host, 'Save')).click())
    expect(onSave.mock.calls[0][0].weight).toBe(20.41)
    void interact(() => exConfigSheet(EXIDX[BENCH], { ...slot, weight: 20.41 }, onSave))
    const again = mountTopSheet()
    void tap(again, 'Weight (lb)', 1)
    expect(valueOf(again, 'Weight (lb)')).toBe('47.5')
  })
})
