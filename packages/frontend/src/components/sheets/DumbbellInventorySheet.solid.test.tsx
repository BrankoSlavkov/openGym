// @vitest-environment happy-dom
// The dumbbell inventory sheet (Settings → Equipment → Dumbbells, issue #376) writes the list of
// bells for the profile's unit, stamped, the way lib/dumbbells.ts reads it. (Solid since B3; moved
// from sheets.dumbbells.test.tsx, the other-unit case from sheets.ex-unit.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { requiredTestValue } from '../../test-required.ts'
import { useStore, DEF } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { withExUnit } from '../../lib/ex-unit.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { dumbbellInventorySheet } from './DumbbellInventorySheet.solid.tsx'
import { mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))
const chips = (host: HTMLDivElement) =>
  [...host.querySelectorAll<HTMLElement>('.chip')].map((c) => c.textContent.trim())

describe('dumbbell inventory sheet', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => unmountAll(mounted))

  it('starts empty, fills the usual rack, and a tap takes a bell off', () => {
    interact(() => dumbbellInventorySheet())
    const host = mountTopSheet(mounted)
    expect(host.textContent).toContain('No list yet')
    interact(() => requiredTestValue(button(host, 'Fill in 2 to 50 kg, every 2')).click())
    expect(requiredTestValue(S().dumbbells.kg).weights).toHaveLength(25)
    expect(requiredTestValue(S().dumbbells.kg)._ts).toEqual(expect.any(Number))
    expect(chips(host)[0]).toBe('2')
    interact(() => requiredTestValue(host.querySelector<HTMLElement>('[aria-label="Remove 2 kg"]')).click())
    expect(requiredTestValue(requiredTestValue(S().dumbbells.kg).weights)[0]).toBe(4)
    interact(() => requiredTestValue(button(host, 'Clear the list')).click())
    expect(requiredTestValue(S().dumbbells.kg).weights).toEqual([])
  })

  // Discord (deamondo): an empty list means any weight, so owning none is a switch of its own.
  it('says "I own no dumbbells" with a switch, stamped, and keeps the list for later', () => {
    useStore.setState((s) => ({ S: { ...s.S, dumbbells: { kg: { weights: [10, 12], _ts: 1 } } } }))
    interact(() => dumbbellInventorySheet())
    const host = mountTopSheet(mounted)
    const sw = () => host.querySelector<HTMLInputElement>('[role="switch"], input[type="checkbox"]')
    expect(host.textContent).toContain('I own no dumbbells')
    expect(chips(host)).toHaveLength(2)
    interact(() => requiredTestValue(sw()).click())
    expect(S().dumbbells.none).toEqual({ on: true, _ts: expect.any(Number) })
    // Nothing to list while you own none; the list itself stays.
    expect(chips(host)).toHaveLength(0)
    expect(button(host, 'Fill in')).toBeUndefined()
    expect(requiredTestValue(S().dumbbells.kg).weights).toEqual([10, 12])
    interact(() => requiredTestValue(sw()).click())
    expect(requiredTestValue(S().dumbbells.none).on).toBe(false)
    expect(chips(host)).toHaveLength(2)
  })

  it('adds a typed weight in order and keeps the other unit alone', () => {
    useStore.setState((s) => ({
      S: { ...s.S, dumbbells: { kg: { weights: [3, 9], _ts: 1 }, lb: { weights: [10], _ts: 1 } } },
    }))
    interact(() => dumbbellInventorySheet())
    const host = mountTopSheet(mounted)
    const input = host.querySelector('input')
    interact(() => {
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
      requiredTestValue(set).call(input, '6')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    interact(() => requiredTestValue(button(host, 'Add')).click())
    expect(requiredTestValue(S().dumbbells.kg).weights).toEqual([3, 6, 9])
    expect(S().dumbbells.lb).toEqual({ weights: [10], _ts: 1 })
  })

  it('offers the lb rack to a lb profile', () => {
    useStore.setState((s) => ({ S: { ...s.S, unit: 'lb' } }))
    interact(() => dumbbellInventorySheet())
    const host = mountTopSheet(mounted)
    interact(() => requiredTestValue(button(host, 'Fill in 5 to 100 lb, every 5')).click())
    expect(requiredTestValue(requiredTestValue(S().dumbbells.lb).weights).slice(0, 3)).toEqual([5, 10, 15])
  })

  // #657: the other unit's list, offered only while an exercise uses it.
  it('the dumbbell list offers the other unit only while an exercise uses it, and edits that list', () => {
    interact(() => dumbbellInventorySheet())
    let host = mountTopSheet(mounted)
    expect(host.querySelector<HTMLElement>('.seg-inline')).toBeNull()
    unmountAll(mounted)
    useStore.setState({ S: { ...S(), exUnit: withExUnit({}, '0294', 'lb', 1) } })
    interact(() => dumbbellInventorySheet())
    host = mountTopSheet(mounted)
    const lb = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'lb')
    interact(() => requiredTestValue(lb).click())
    interact(() => requiredTestValue(button(host, 'Fill in 5 to 100 lb, every 5')).click())
    expect(requiredTestValue(requiredTestValue(S().dumbbells.lb).weights)[0]).toBe(5)
    expect(S().dumbbells.kg).toBeUndefined()
  })
})
