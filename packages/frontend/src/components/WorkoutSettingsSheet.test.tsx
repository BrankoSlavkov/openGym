import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { WorkoutSettings } from './WorkoutSettingsSheet.tsx'
import { useUI } from '../store/useUI.ts'
import { useStore, type ProfileState } from '../store/useStore.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


const sound = vi.hoisted(() => ({ canVibrate: true, iPhone: false }))
vi.mock('../lib/sound.ts', () => ({
  unlock: vi.fn(),
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  vibrateSupported: () => sound.canVibrate,
  appleTouchDevice: () => sound.iPhone,
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => true }))
const navTo = vi.hoisted(() => vi.fn())
vi.mock('../lib/nav.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/nav.ts')>()
  real.setNav(navTo)
  return real
})

let host: HTMLElementTagNameMap['div'], root: TestRoot, originalS: ProfileState|undefined, close: () => void

beforeEach(() => {
  originalS = useStore.getState().S
  useStore.setState({
    S: {
      ...originalS,
      restSec: 90,
      sound: false,
      vibrate: true,
      timerFlash: false,
      keepAwake: true,
      workoutView: 'cards',
      effort: 'none',
      gifSize: 'full',
      active: { id: 'a', name: 'Push', start: Date.now(), cur: 0, entries: [], workoutView: 'list' },
    },
  })
  useUI.setState({ sheets: [] })
  sound.canVibrate = true
  sound.iPhone = false
  close = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => root.render(<WorkoutSettings close={close} />))
})

afterEach(() => {
  void interact(() => root.render(null))
  useUI.setState({ sheets: [] })
  useStore.setState({ S: originalS })
  host.remove()
  navTo.mockReset()
})

const row = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const S = () => useStore.getState().S

describe('the in-workout settings sheet', () => {
  it('has the rows people change at the gym, then All settings', () => {
    expect([...host.querySelectorAll<HTMLElement>('.lrow-t')].map((e) => e.textContent)).toEqual([
      'Rest timer',
      'Play a sound',
      'Vibrate',
      'Flash the screen',
      'Keep screen awake',
      'Layout',
      'Effort per set',
      'Swipe actions',
      'Exercise animations',
      'All settings',
    ])
    expect(requiredTestValue(requiredTestValue(row('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('1:30')
    expect(requiredTestValue(requiredTestValue(row('Keep screen awake')).querySelector<HTMLElement>('.lrow-s')).textContent).toMatch(/^The screen stays on/)
    expect(requiredTestValue(row('Exercise animations')).querySelector<HTMLElement>('.lrow-s')).toBeNull()
  })

  it('writes the same fields as Settings', () => {
    void interact(() => requiredTestValue(requiredTestValue(row('Play a sound')).querySelector<HTMLButtonElement>('[role=switch]')).click())
    void interact(() => requiredTestValue(requiredTestValue(row('Vibrate')).querySelector<HTMLButtonElement>('[role=switch]')).click())
    void interact(() => requiredTestValue(requiredTestValue(row('Flash the screen')).querySelector<HTMLButtonElement>('[role=switch]')).click())
    void interact(() => requiredTestValue(requiredTestValue(row('Keep screen awake')).querySelector<HTMLButtonElement>('[role=switch]')).click())
    void interact(() => requiredTestValue([...requiredTestValue(row('Effort per set')).querySelectorAll('button')].find((b) => b.textContent === 'RIR')).click())
    void interact(() =>
      requiredTestValue([...requiredTestValue(row('Exercise animations')).querySelectorAll('button')].find((b) => b.textContent === 'Small')).click(),
    )
    expect(S()).toMatchObject({
      sound: true,
      vibrate: false,
      timerFlash: true,
      keepAwake: false,
      effort: 'rir',
      gifSize: 'mini',
    })
  })

  it('shows this session’s layout, and a pick here is saved and replaces it', () => {
    expect(requiredTestValue(requiredTestValue(row('Layout')).querySelector<HTMLButtonElement>('button.on')).textContent).toBe('List')
    void interact(() => requiredTestValue([...requiredTestValue(row('Layout')).querySelectorAll('button')].find((b) => b.textContent === 'Compact')).click())
    expect(S().workoutView).toBe('compact')
    expect(requiredTestValue(S().active).workoutView).toBeUndefined()
  })

  it('sets the rest timer on the wheel, 0:00 being off', () => {
    void interact(() => requiredTestValue(row('Rest timer')).click())
    const sheet = useUI.getState().sheets.at(-1)
    const el = document.createElement('div')
    document.body.appendChild(el)
    const r = mountRoot(el)
    interact(() => r.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
    expect($(el, 'h3').textContent).toBe('Rest timer')
    expect($(el, '.dw-read').textContent).toBe('1:30')
    interact(() => requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Done')).click())
    expect(S().restSec).toBe(90)
    interact(() => r.unmount())
    el.remove()
  })

  it('greys Vibrate out on an iPhone and says why', () => {
    sound.canVibrate = false
    sound.iPhone = true
    void interact(() => root.render(<WorkoutSettings close={close} key="iphone" />))
    expect(requiredTestValue(row('Vibrate')).classList.contains('dis')).toBe(true)
    expect(requiredTestValue(requiredTestValue(row('Vibrate')).querySelector<HTMLElement>('.lrow-s')).textContent).toBe('Not on iPhone')
    expect(requiredTestValue(requiredTestValue(row('Vibrate')).querySelector<HTMLButtonElement>('[role=switch]')).disabled).toBe(true)
  })

  it('goes to Settings → Workout from All settings, closing the sheet', () => {
    void interact(() => requiredTestValue(row('All settings')).click())
    expect(close).toHaveBeenCalled()
    expect(navTo).toHaveBeenCalledWith('/settings/workout')
  })

  // The sheet's own history entry used to stay behind: back from Settings went to the workout, and
  // the next back landed on the same workout again and seemed to do nothing.
  it("Settings takes the sheet's history entry instead of leaving it behind", () => {
    history.pushState({ openGymSheet: true }, '')
    void interact(() => requiredTestValue(row('All settings')).click())
    expect(navTo).toHaveBeenCalledWith('/settings/workout', { replace: true })
    history.replaceState(null, '')
  })
})
