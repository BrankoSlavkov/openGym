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

describe('Settings — workout view', () => {
  it('offers Cards / List / Compact / Focus and writes workoutView to the store', () => {
    mount()
    expect(['Cards', 'List', 'Compact', 'Focus'].every((label) => segButton(label))).toBe(true)
    expect(requiredTestValue(segButton('Cards')).getAttribute('aria-pressed')).toBe('true')

    for (const [label, value] of [
      ['List', 'list'],
      ['Compact', 'compact'],
      ['Focus', 'focus'],
      ['Cards', 'cards'],
    ]) {
      interact(() => {
        requiredTestValue(segButton(label)).click()
      })
      expect(useStore.getState().S.workoutView).toBe(value)
      mount()
      expect(requiredTestValue(segButton(label)).getAttribute('aria-pressed')).toBe('true')
    }
  })

  it('shows a legacy/absent value as Cards', () => {
    Object.assign(useStore.getState().S, { workoutView: 'grid' })
    mount()
    expect(requiredTestValue(segButton('Cards')).getAttribute('aria-pressed')).toBe('true')
    expect(requiredTestValue(segButton('Focus')).getAttribute('aria-pressed')).toBe('false')
  })
})
