/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import WorkoutPage from './settings/WorkoutPage.solid.tsx'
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

const mount = () => interact(() => root.render(() => <WorkoutPage />))
const segButton = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === label)

describe('Settings — exercise animations', () => {
  it('offers Full / Small / Hidden and writes gifSize to the store', () => {
    mount()
    expect(segButton('Full')).toBeTruthy()
    expect(segButton('Small')).toBeTruthy()
    expect(segButton('Hidden')).toBeTruthy()
    expect(requiredTestValue(segButton('Full')).getAttribute('aria-pressed')).toBe('true')
    interact(() => {
      requiredTestValue(segButton('Hidden')).click()
    })
    expect(useStore.getState().S.gifSize).toBe('off')
    mount()
    expect(requiredTestValue(segButton('Hidden')).getAttribute('aria-pressed')).toBe('true')
    interact(() => {
      requiredTestValue(segButton('Small')).click()
    })
    expect(useStore.getState().S.gifSize).toBe('mini')
  })

  it('shows a legacy/absent value as Full', () => {
    const { gifSize: _gifSize, ...legacy } = useStore.getState().S
    setSettingsProfile(legacy)
    mount()
    expect(requiredTestValue(segButton('Full')).getAttribute('aria-pressed')).toBe('true')
    expect(requiredTestValue(segButton('Hidden')).getAttribute('aria-pressed')).toBe('false')
  })
})
