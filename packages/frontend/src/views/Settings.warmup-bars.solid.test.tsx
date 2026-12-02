/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import EquipmentCard from './settings/EquipmentCard.solid.tsx'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { buttonIn } from '../components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import WorkoutPage from './settings/WorkoutPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import { mountTopSheet, unmountAll } from '../components/sheets/top-sheet.test-util.ts'

beforeAll(() => loadSolidSheets())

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

const mount = (page: 'workout' | 'equipment') =>
  interact(() => root.render(() => (page === 'equipment' ? <EquipmentCard /> : <WorkoutPage />)))
const row = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )
const pick = (label: string) => {
  const box = mountTopSheet(mounted)
  const choice = [...box.querySelectorAll<HTMLElement>('.menu-item')].find((item) => item.textContent.trim() === label)
  interact(() => requiredTestValue(choice).click())
  box.remove()
}

// Discord (seals187): one warm-up rest for every exercise without its own.
describe('Settings: rest between warm-ups', () => {
  it('an older profile reads like the work sets and stores nothing', () => {
    mount('workout')
    expect(
      requiredTestValue(requiredTestValue(row('Rest between warm-ups')).querySelector<HTMLElement>('.lrow-v'))
        .textContent,
    ).toBe('Like the work sets')
    expect('warmupRestSec' in useStore.getState().S).toBe(false)
  })

  it('no timer is a 0, a picked time its seconds, and like the work sets takes the key away', () => {
    mount('workout')
    interact(() => requiredTestValue(row('Rest between warm-ups')).click())
    pick('No timer')
    expect(useStore.getState().S.warmupRestSec).toBe(0)
    mount('workout')
    expect(
      requiredTestValue(requiredTestValue(row('Rest between warm-ups')).querySelector<HTMLElement>('.lrow-v'))
        .textContent,
    ).toBe('No timer')
    interact(() => requiredTestValue(row('Rest between warm-ups')).click())
    pick('Pick a time')
    const wheel = mountTopSheet(mounted)
    interact(() => requiredTestValue(buttonIn(wheel, 'Done')).click())
    wheel.remove()
    expect(useStore.getState().S.warmupRestSec).toBe(30)
    mount('workout')
    expect(
      requiredTestValue(requiredTestValue(row('Rest between warm-ups')).querySelector<HTMLElement>('.lrow-v'))
        .textContent,
    ).toBe('30s')
    interact(() => requiredTestValue(row('Rest between warm-ups')).click())
    pick('Like the work sets')
    expect('warmupRestSec' in useStore.getState().S).toBe(false)
  })
})

// Discord (adam934912): Your bars sits next to the plates and says which bars are yours.
describe('Settings: your bars', () => {
  it('reads the standard bars, then the ones you set for this unit', () => {
    mount('equipment')
    expect(requiredTestValue(row('Your bars')).textContent).toContain('Standard bars. Tap if yours are lighter.')
    interact(() =>
      useStore.getState().update((S) => {
        S.barDefaults = { kg: { 'olympic barbell': 15 }, lb: { barbell: 35 } }
      }),
    )
    mount('equipment')
    expect(requiredTestValue(row('Your bars')).textContent).toContain('Olympic barbell 15 kg')
    expect(requiredTestValue(row('Your bars')).textContent).not.toContain('35')
  })
})
