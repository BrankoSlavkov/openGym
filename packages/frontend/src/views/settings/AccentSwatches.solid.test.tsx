/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { requiredTestValue } from '../../test-required.ts'
import { useStore } from '../../store/useStore.ts'
import { typeInto } from '../../components/sheets/top-sheet.test-util.ts'
import { setSettingsProfile } from './profile-fixture.test-util.ts'
import { AccentSwatches } from './AccentSwatches.solid.tsx'

let host: HTMLDivElement
let root: TestRoot
beforeEach(() => {
  vi.useFakeTimers()
  setSettingsProfile({ accent: 'lime' })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <AccentSwatches />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
  document.documentElement.removeAttribute('style')
  document.documentElement.removeAttribute('data-accent')
})
const picker = () => requiredTestValue(host.querySelector<HTMLInputElement>('input[type="color"]'))
const saved = () => useStore.getState().S.accentCustom

describe('custom accent', () => {
  it('previews input without writing, saves on change, and preserves the color when switching to a preset', () => {
    const input = picker()
    interact(() => typeInto(input, '#fd9259'))
    expect(document.documentElement.dataset.accent).toBe('custom')
    expect(saved()).toBeUndefined()
    const newer = '#c86189'
    interact(() => typeInto(input, newer))
    interact(() => input.dispatchEvent(new Event('change', { bubbles: true })))
    expect(saved()).toBe(newer)
    expect(useStore.getState().S.accent).toBe('custom')

    interact(() => requiredTestValue(host.querySelector<HTMLButtonElement>('.swatch:not(.swatch-own)')).click())
    expect(host.querySelector('input[type="color"]')).toBeNull()
    expect(saved()).toBe(newer)
    interact(() => requiredTestValue(host.querySelector<HTMLButtonElement>('[aria-label="Your own color"]')).click())
    expect(picker().value).toBe(newer)
  })

  it('saves after the drag settles or when the page closes', () => {
    interact(() => typeInto(picker(), '#a14499'))
    interact(() => vi.advanceTimersByTime(399))
    expect(saved()).toBeUndefined()
    interact(() => vi.advanceTimersByTime(1))
    expect(saved()).toBe('#a14499')
    interact(() => typeInto(picker(), '#35837a'))
    expect(saved()).toBe('#a14499')
    interact(() => root.unmount())
    expect(saved()).toBe('#35837a')
  })
})
