/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../../test-required.ts'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'

import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { setSettingsProfile } from '../../views/settings/profile-fixture.test-util.ts'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './top-sheet.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import WorkoutLogging from '../../views/settings/WorkoutLogging.solid.tsx'

beforeAll(() => loadSolidSheets())
const mounted: TestRoot[] = []
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  setSettingsProfile({})
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  unmountAll(mounted)
  document.body.replaceChildren()
  interact(() => root.unmount())
  host.remove()
})
describe('New exercises start with', () => {
  it('steps the sets down and saves them; back to 3 × 10 saves nothing at all', () => {
    interact(() => root.render(() => <WorkoutLogging />))
    const row = [...host.querySelectorAll<HTMLElement>('.lrow')].find(
      (el) => el.querySelector('.lrow-t')?.textContent === 'New exercises start with',
    )
    expect(requiredTestValue(row).textContent).toContain('3 × 10 · 3 × 0:45')

    interact(() => requiredTestValue(row).click())
    const sheet = mountTopSheet(mounted)
    const minus = [...sheet.querySelectorAll('button')].find((b) =>
      /Decrease|−|-/.test(b.getAttribute('aria-label') || b.textContent),
    )
    interact(() => requiredTestValue(minus).click())
    interact(() => requiredTestValue(buttonIn(sheet, 'Save')).click())
    expect(useStore.getState().S.newExDefaults).toEqual({ sets: 2, reps: 10, sec: 45 })
    expect(requiredTestValue(row).textContent).toContain('2 × 10 · 2 × 0:45')
    expect(useUI.getState().sheets).toHaveLength(0)

    interact(() => requiredTestValue(row).click())
    const reset = mountTopSheet(mounted)
    interact(() => requiredTestValue(buttonIn(reset, 'Back to 3 × 10')).click())
    interact(() => requiredTestValue(buttonIn(reset, 'Save')).click())
    expect('newExDefaults' in useStore.getState().S).toBe(false)
  })
})
