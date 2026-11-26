import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// A machine's own weight stack (issue #688): the editor under Plate loading writes the weights a
// machine really has for that exercise, stamped, the way lib/dumbbells.ts stackOf reads them.
import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, DEF } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { barWeightSheet, loadSolidSheets } from './sheets.tsx'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

// The Solid sheets load on first use; loaded ahead, they open in the same tick.
beforeAll(() => loadSolidSheets())

const FLY = '0596' // lever seated fly
const SQUAT = '0043' // barbell
const DIP = '0009' // assisted chest dip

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
const type = (input: { dispatchEvent: (arg0: Event) => void }, v: string) =>
  interact(() => {
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    requiredTestValue(set).call(input, v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
const field = (host: HTMLDivElement, label: string) => host.querySelector<HTMLElement>(`input[aria-label="${label}"]`)

describe('weight stack editor', () => {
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

  it('fills an even stack, takes the odd weight added, and a tap takes one off', () => {
    void interact(() => barWeightSheet(FLY, { id: FLY }))
    const host = mountTopSheet()
    expect(host.textContent).toContain('Weight stack')
    expect(host.textContent).toContain('No list yet')
    type(requiredTestValue(field(host, 'Weight stack: First (kg)')), '5')
    type(requiredTestValue(field(host, 'Weight stack: Step (kg)')), '6.8')
    type(requiredTestValue(field(host, 'How many')), '4')
    void interact(() => requiredTestValue(button(host, 'Fill in')).click())
    expect(S().stackWeights[FLY]).toMatchObject({ unit: 'kg', weights: [5, 11.8, 18.6, 25.4], _ts: expect.any(Number) })
    type(requiredTestValue(field(host, 'Weight stack: Weight (kg)')), '11.3')
    void interact(() => requiredTestValue(button(host, 'Add')).click())
    expect(S().stackWeights[FLY].weights).toEqual([5, 11.3, 11.8, 18.6, 25.4])
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('[aria-label="Remove 11.8 kg"]')).click())
    expect(S().stackWeights[FLY].weights).toEqual([5, 11.3, 18.6, 25.4])
    void interact(() => requiredTestValue(button(host, 'Clear the list')).click())
    expect(S().stackWeights[FLY]).toEqual({ _ts: expect.any(Number) })
  })

  it('takes a pasted list, and the quick fill adds a second run once there is a list (#926)', () => {
    void interact(() => barWeightSheet(FLY, { id: FLY }))
    const host = mountTopSheet()
    void interact(() => requiredTestValue(button(host, 'Add several at once')).click())
    const area = host.querySelector<HTMLElement>('textarea[aria-label="Weights (kg)"]')
    interact(() => {
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')).set
      requiredTestValue(set).call(area, '5\n11.3\n18.1, 25')
      requiredTestValue(area).dispatchEvent(new Event('input', { bubbles: true }))
    })
    void interact(() => requiredTestValue(button(host, 'Add all')).click())
    expect(S().stackWeights[FLY].weights).toEqual([5, 11.3, 18.1, 25])
    expect(host.querySelector('textarea')).toBeNull()
    expect(button(host, 'Fill in')).toBeUndefined()
    type(requiredTestValue(field(host, 'Weight stack: First (kg)')), '30')
    type(requiredTestValue(field(host, 'Weight stack: Step (kg)')), '5')
    type(requiredTestValue(field(host, 'How many')), '3')
    void interact(() => requiredTestValue(button(host, 'Add these')).click())
    expect(S().stackWeights[FLY].weights).toEqual([5, 11.3, 18.1, 25, 30, 35, 40])
  })

  it('is not offered on a barbell or an assistance machine', () => {
    void interact(() => barWeightSheet(SQUAT, { id: SQUAT }))
    expect(mountTopSheet().textContent).not.toContain('Weight stack')
    void interact(() => barWeightSheet(DIP, { id: DIP }))
    expect(mountTopSheet().textContent).not.toContain('Weight stack')
  })
})
