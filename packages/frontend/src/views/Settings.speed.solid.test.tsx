/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Settings → General → Speed unit (Discord "miles per hour"): follows the weight unit until
// chosen, and choosing converts nothing — speeds stay stored in km/h.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import UnitsPage from './settings/UnitsPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  setSettingsProfile({
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    routines: [],
    exWeights: {},
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <UnitsPage />))
const segButton = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === label)

describe('Settings — speed unit', () => {
  it('shows km/h for a kg profile and mph for a pound profile until one is chosen', () => {
    mount()
    expect(requiredTestValue(segButton('km/h')).getAttribute('aria-pressed')).toBe('true')
    interact(() => root.unmount())
    root = mountRoot(host)
    useStore.getState().S.unit = 'lb'
    mount()
    expect(requiredTestValue(segButton('mph')).getAttribute('aria-pressed')).toBe('true')
  })

  it('stores the choice and nothing else', () => {
    useStore.getState().S.routines = [{ id: 'c', name: 'Cardio', ex: [{ id: '2138', sets: 1, min: 20, speed: 8 }] }]
    const before = structuredClone(useStore.getState().S)
    mount()
    interact(() => {
      requiredTestValue(segButton('mph')).click()
    })
    expect(useStore.getState().S.speedUnit).toBe('mph')
    expect({ ...useStore.getState().S, speedUnit: undefined }).toEqual({ ...before, speedUnit: undefined })
    mount()
    expect(requiredTestValue(segButton('mph')).getAttribute('aria-pressed')).toBe('true')
    interact(() => {
      requiredTestValue(segButton('km/h')).click()
    })
    expect(useStore.getState().S.speedUnit).toBe('kmh')
  })
})
