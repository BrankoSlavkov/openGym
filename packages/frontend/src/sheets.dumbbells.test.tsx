import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The dumbbell inventory sheet (Settings → Equipment → Dumbbells, issue #376) writes the list of
// bells for the profile's unit, stamped, the way lib/dumbbells.ts reads it.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, DEF } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { dumbbellInventorySheet } from './sheets.tsx'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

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
const button = (host: HTMLDivElement, text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))
const chips = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLElement>('.chip')].map((c) => c.textContent.trim())

describe('dumbbell inventory sheet', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
    useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg' }, user: null })
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('starts empty, fills the usual rack, and a tap takes a bell off', () => {
    void interact(() => dumbbellInventorySheet())
    const host = mountTopSheet()
    expect(host.textContent).toContain('No list yet')
    void interact(() => requiredTestValue(button(host, 'Fill in 2 to 50 kg, every 2')).click())
    expect(requiredTestValue(S().dumbbells.kg).weights).toHaveLength(25)
    expect(requiredTestValue(S().dumbbells.kg)._ts).toEqual(expect.any(Number))
    expect(chips(host)[0]).toBe('2')
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('[aria-label="Remove 2 kg"]')).click())
    expect(requiredTestValue(requiredTestValue(S().dumbbells.kg).weights)[0]).toBe(4)
    void interact(() => requiredTestValue(button(host, 'Clear the list')).click())
    expect(requiredTestValue(S().dumbbells.kg).weights).toEqual([])
  })

  // Discord (deamondo): an empty list means any weight, so owning none is a switch of its own.
  it('says "I own no dumbbells" with a switch, stamped, and keeps the list for later', () => {
    useStore.setState((s) => ({ S: { ...s.S, dumbbells: { kg: { weights: [10, 12], _ts: 1 } } } }))
    void interact(() => dumbbellInventorySheet())
    const host = mountTopSheet()
    const sw = () => host.querySelector<HTMLInputElement>('[role="switch"], input[type="checkbox"]')
    expect(host.textContent).toContain('I own no dumbbells')
    expect(chips(host)).toHaveLength(2)
    void interact(() => requiredTestValue(sw()).click())
    expect(S().dumbbells.none).toEqual({ on: true, _ts: expect.any(Number) })
    // Nothing to list while you own none; the list itself stays.
    expect(chips(host)).toHaveLength(0)
    expect(button(host, 'Fill in')).toBeUndefined()
    expect(requiredTestValue(S().dumbbells.kg).weights).toEqual([10, 12])
    void interact(() => requiredTestValue(sw()).click())
    expect(requiredTestValue(S().dumbbells.none).on).toBe(false)
    expect(chips(host)).toHaveLength(2)
  })

  it('adds a typed weight in order and keeps the other unit alone', () => {
    useStore.setState((s) => ({
      S: { ...s.S, dumbbells: { kg: { weights: [3, 9], _ts: 1 }, lb: { weights: [10], _ts: 1 } } },
    }))
    void interact(() => dumbbellInventorySheet())
    const host = mountTopSheet()
    const input = host.querySelector('input')
    interact(() => {
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
      requiredTestValue(set).call(input, '6')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    void interact(() => requiredTestValue(button(host, 'Add')).click())
    expect(requiredTestValue(S().dumbbells.kg).weights).toEqual([3, 6, 9])
    expect(S().dumbbells.lb).toEqual({ weights: [10], _ts: 1 })
  })

  it('offers the lb rack to a lb profile', () => {
    useStore.setState((s) => ({ S: { ...s.S, unit: 'lb' } }))
    void interact(() => dumbbellInventorySheet())
    const host = mountTopSheet()
    void interact(() => requiredTestValue(button(host, 'Fill in 5 to 100 lb, every 5')).click())
    expect(requiredTestValue(requiredTestValue(S().dumbbells.lb).weights).slice(0, 3)).toEqual([5, 10, 15])
  })
})
