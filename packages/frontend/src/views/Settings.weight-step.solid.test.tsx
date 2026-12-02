/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import UnitsPage from './settings/UnitsPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'
import { buttonIn } from '../components/sheets/top-sheet.test-util.ts'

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
    exWeights: {},
    routines: [
      {
        id: 'r',
        name: 'Plan',
        ex: [
          { id: '0025', sets: 3, reps: 5, inc: 2.5 },
          { id: '0031', sets: 3, reps: 8, inc: 5 },
          { id: '0032', sets: 3, reps: 8 },
        ],
      },
    ],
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

const mount = () => interact(() => root.render(() => <UnitsPage />))
const rowOf = (text: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes(text))
const choose = (label: string | undefined) => {
  interact(() => {
    requiredTestValue(rowOf('Weight step')).click()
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

describe('Settings: one weight step for every exercise', () => {
  it('starts on Automatic and offers no bulk change', () => {
    mount()
    expect(requiredTestValue(rowOf('Weight step')).textContent).toContain('Automatic')
    expect(rowOf('Apply to all exercises')).toBeUndefined()
  })

  it('picks 0.25 kg for this unit only, then applies it to every exercise after asking how many', () => {
    mount()
    choose('0.25 kg')
    expect(useStore.getState().S.wstep).toEqual({ kg: 0.25 })
    mount()
    const apply = rowOf('Apply to all exercises')
    expect(requiredTestValue(apply).textContent).toContain('2 exercises have a step of their own.')
    interact(() => {
      requiredTestValue(apply).click()
    })
    const dialog = mountTopSheet(mounted)
    expect(dialog.querySelector('h3')?.textContent).toBe('Use 0.25 kg for every exercise?')
    expect(dialog.textContent).toContain('2 exercises in your routines change to it.')
    interact(() => requiredTestValue(buttonIn(dialog, 'Apply to all')).click())
    dialog.remove()
    expect(requiredTestValue(useStore.getState().S.routines)[0].ex.map((e) => e.inc)).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    mount()
    expect(rowOf('Apply to all exercises')).toBeUndefined()
  })

  it('offers 0.1 in pounds as well', () => {
    useStore.getState().S.unit = 'lb'
    mount()
    choose('0.1 lb')
    expect(useStore.getState().S.wstep).toEqual({ lb: 0.1 })
  })
})
