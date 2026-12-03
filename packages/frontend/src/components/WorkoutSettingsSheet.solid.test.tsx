/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The in-workout settings sheet in Solid (migration-plan.md, E1; the same cases as
// WorkoutSettingsSheet.test.tsx): the rows people change at the gym, the same fields as Settings, this
// session's layout replaced by a pick, the rest wheel, Vibrate on an iPhone, and All settings.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const sound = vi.hoisted(() => ({ canVibrate: true, iPhone: false }))
vi.mock('../lib/sound.ts', async (orig) => ({
  ...(await orig<object>()),
  unlock: vi.fn(),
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

import { useUI } from '../store/useUI.ts'
import { useStore, type ProfileState } from '../store/useStore.ts'
import { requiredTestValue } from '../test-required.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { loadSolidSheets, workoutSettingsSheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
import { WorkoutSettings } from './WorkoutSettingsSheet.solid.tsx'

beforeAll(() => loadSolidSheets())

const mounted: TestRoot[] = []
let host: HTMLDivElement, originalS: ProfileState | undefined, close: () => void

function draw() {
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(() => <WorkoutSettings close={close} />))
}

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
  draw()
})

afterEach(() => {
  unmountAll(mounted)
  useUI.setState({ sheets: [] })
  useStore.setState({ S: originalS })
  navTo.mockReset()
})

const row = (title: string) =>
  requiredTestValue(
    [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title),
  )
const S = () => useStore.getState().S
const tap = (el: Element | null | undefined) => interact(() => requiredTestValue(el as HTMLElement | null).click())
const option = (title: string, label: string) =>
  [...row(title).querySelectorAll('button')].find((b) => b.textContent === label)

describe('the in-workout settings sheet', () => {
  it('has the rows people change at the gym, then All settings', () => {
    expect([...host.querySelectorAll('.lrow-t')].map((e) => e.textContent)).toEqual([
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
    expect($(row('Rest timer'), '.lrow-v').textContent).toBe('1:30')
    expect($(row('Keep screen awake'), '.lrow-s').textContent).toMatch(/^The screen stays on/)
    expect(row('Exercise animations').querySelector('.lrow-s')).toBeNull()
    // Each switch is named after its row.
    expect($(row('Play a sound'), '[role=switch]').getAttribute('aria-label')).toBe('Play a sound')
  })

  it('writes the same fields as Settings, and shows them', () => {
    tap(row('Play a sound').querySelector('[role=switch]'))
    tap(row('Vibrate').querySelector('[role=switch]'))
    tap(row('Flash the screen').querySelector('[role=switch]'))
    tap(row('Keep screen awake').querySelector('[role=switch]'))
    tap(option('Effort per set', 'RIR'))
    tap(option('Exercise animations', 'Small'))
    tap(row('Swipe actions').querySelector('[role=switch]'))
    expect(S()).toMatchObject({
      sound: true,
      vibrate: false,
      timerFlash: true,
      keepAwake: false,
      effort: 'rir',
      gifSize: 'mini',
    })
    expect(S().wc?.swipeSets).toBe(false)
    expect($(row('Play a sound'), '[role=switch]').getAttribute('aria-checked')).toBe('true')
    expect(requiredTestValue(option('Effort per set', 'RIR')).classList.contains('on')).toBe(true)
  })

  it('shows this session’s layout, and a pick here is saved and replaces it', () => {
    expect($(row('Layout'), 'button.on').textContent).toBe('List')
    tap(option('Layout', 'Compact'))
    expect(S().workoutView).toBe('compact')
    expect(requiredTestValue(S().active).workoutView).toBeUndefined()
    expect($(row('Layout'), 'button.on').textContent).toBe('Compact')
  })

  it('sets the rest timer on the wheel, 0:00 being off', () => {
    tap(row('Rest timer'))
    const el = mountTopSheet(mounted)
    expect($(el, 'h3').textContent).toBe('Rest timer')
    expect($(el, '.dw-read').textContent).toBe('1:30')
    tap(buttonIn(el, 'Done'))
    expect(S().restSec).toBe(90)
  })

  it('greys Vibrate out on an iPhone and says why', () => {
    sound.canVibrate = false
    sound.iPhone = true
    unmountAll(mounted)
    draw()
    expect(row('Vibrate').classList.contains('dis')).toBe(true)
    expect($(row('Vibrate'), '.lrow-s').textContent).toBe('Not on iPhone')
    expect($<HTMLButtonElement>(row('Vibrate'), '[role=switch]').disabled).toBe(true)
  })

  it('goes to Settings → Workout from All settings, closing the sheet', () => {
    tap(row('All settings'))
    expect(close).toHaveBeenCalled()
    expect(navTo).toHaveBeenCalledWith('/settings/workout')
  })

  it("Settings takes the sheet's history entry instead of leaving it behind", () => {
    history.pushState({ openGymSheet: true }, '')
    tap(row('All settings'))
    expect(navTo).toHaveBeenCalledWith('/settings/workout', { replace: true })
    history.replaceState(null, '')
  })

  it('opens from the lazy chunk, and Done closes it', () => {
    workoutSettingsSheet()
    const el = mountTopSheet(mounted)
    expect($(el, 'h3').textContent).toBe('Workout settings')
    tap(buttonIn(el, 'Done'))
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
