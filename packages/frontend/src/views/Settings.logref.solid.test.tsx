/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import WorkoutPage from './settings/WorkoutPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'

import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import { mountTopSheet, unmountAll } from '../components/sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  useUI.setState({ sheets: [] })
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
  unmountAll(mounted)
  interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <WorkoutPage />))
const row = () =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Shown under each exercise'))
const choose = (label: string | undefined) => {
  interact(() => {
    requiredTestValue(row()).click()
  })
  const box = mountTopSheet(mounted)
  const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find(
    (b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === label,
  )
  expect(option).toBeTruthy()
  interact(() => {
    requiredTestValue(option).click()
  })
  box.remove()
}

// #173: the line under each exercise can hold the rows against the best set instead of last time.
// The workout switches it with a tap on the line; Settings is where the choice can be found.
describe('Settings — shown under each exercise', () => {
  it('reads an older profile without the setting as last time', () => {
    mount()
    expect(row()).toBeTruthy()
    expect(requiredTestValue(row()).textContent).toContain('Last time')
  })

  it('switches to the best set and back, writing logRef to the store', () => {
    mount()
    choose('Best set')
    expect(useStore.getState().S.logRef).toBe('best')
    mount()
    expect(requiredTestValue(row()).textContent).toContain('Best set')
    choose('Last time')
    expect(useStore.getState().S.logRef).toBe('last')
  })
})
