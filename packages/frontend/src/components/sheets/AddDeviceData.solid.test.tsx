/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The sign-in question about entries logged while signed out: a count of one reads in the
// singular ("1 workout and 1 weigh-in"), per noun; the question is asked in a locked confirm sheet
// and resolves true for "Add them". (Was sheets.add-device-data.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useUI } from '../../store/useUI.ts'
import { interactAsync, type TestRoot } from '../../test-mount.ts'
import { askAddDeviceData } from './AddDeviceData.solid.ts'
import { addDeviceDataMessage, addDeviceSetupMessage } from './add-device-text.ts'
import { buttonIn, mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const mounted: TestRoot[] = []
beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('addDeviceDataMessage', () => {
  it('says "1 workout and 1 weigh-in", not "1 workouts and 1 weigh-ins"', () => {
    expect(addDeviceDataMessage(1, 1)).toMatch(/^1 workout and 1 weigh-in were logged/)
    expect(addDeviceDataMessage(1, 3)).toMatch(/^1 workout and 3 weigh-ins were logged/)
    expect(addDeviceDataMessage(4, 1)).toMatch(/^4 workouts and 1 weigh-in were logged/)
    expect(addDeviceDataMessage(2, 5)).toMatch(/^2 workouts and 5 weigh-ins were logged/)
    expect(addDeviceDataMessage(0, 2)).toMatch(/^0 workouts and 2 weigh-ins were logged/)
  })

  it('a plan made here alone is asked about in its own words', () => {
    expect(addDeviceSetupMessage(0)).toMatch(/^Your plan, notes or gym cards/)
    expect(addDeviceSetupMessage(1)).toMatch(/^1 routine was made/)
    expect(addDeviceSetupMessage(3)).toMatch(/^3 routines were made/)
  })
})

describe('askAddDeviceData', () => {
  it('asks in a sheet that cannot be swiped away, and resolves true for Add them', async () => {
    const answer = askAddDeviceData({ workouts: 2, bodyweight: 1, customEx: 0 })
    expect(useUI.getState().sheets.at(-1)!.locked).toBe(true)
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe("Add this device's workouts to your profile?")
    expect(host.textContent).toContain('2 workouts and 1 weigh-in were logged')
    await interactAsync(() => buttonIn(host, 'Add them')!.click())
    await expect(answer).resolves.toBe(true)
  })

  it('resolves false for Keep profile as is, asking about the plan when nothing was logged', async () => {
    const answer = askAddDeviceData({ workouts: 0, bodyweight: 0, customEx: 0, routines: 1 })
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe("Add this device's plan to your profile?")
    await interactAsync(() => buttonIn(host, 'Keep profile as is')!.click())
    await expect(answer).resolves.toBe(false)
  })
})
