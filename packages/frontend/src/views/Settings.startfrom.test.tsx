/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import AdvancedPage from './settings/AdvancedPage.solid.tsx'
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

const mount = () => interact(() => root.render(() => <AdvancedPage />))
const row = () =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Planned sessions start from'))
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

describe('Settings — planned sessions start from', () => {
  it('reads an older profile without the setting as the plan', () => {
    mount()
    expect(row()).toBeTruthy()
    expect(requiredTestValue(row()).textContent).toContain('Your plan')
  })

  it('switches to the last session and back, writing startFrom to the store', () => {
    mount()
    choose('Your last session')
    expect(useStore.getState().S.startFrom).toBe('last')
    mount()
    expect(requiredTestValue(row()).textContent).toContain('Your last session')
    choose('Your plan')
    expect(useStore.getState().S.startFrom).toBe('plan')
  })

  it('shows the warm-up carry-over subtitle', () => {
    mount()
    interact(() => {
      requiredTestValue(row()).click()
    })
    const box = mountTopSheet(mounted)
    const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find(
      (button) => button.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Your last session',
    )
    expect(option?.querySelector<HTMLElement>('.lrow-s')?.textContent).toBe(
      'The reps you logged last time in that routine, carried over, and any warm-ups you set up yourself. With progression off, the weight too.',
    )
    box.remove()
  })
})

describe('Settings: last time means (#770)', () => {
  const lastRow = () =>
    [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Last time means'))
  const pick = (label: string | undefined) => {
    interact(() => {
      requiredTestValue(lastRow()).click()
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

  it('reads an older profile without the setting as this routine', () => {
    mount()
    expect(requiredTestValue(lastRow()).textContent).toContain('This routine')
  })

  it('switches to any workout and back, writing lastFrom to the store', () => {
    mount()
    pick('Any workout')
    expect(useStore.getState().S.lastFrom).toBe('any')
    mount()
    expect(requiredTestValue(lastRow()).textContent).toContain('Any workout')
    pick('This routine')
    expect(useStore.getState().S.lastFrom).toBe('routine')
  })
})
