/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// Settings → Plan & schedule → How you train: the control's selection is DERIVED from the live queue (never stored),
// Fixed Week clears the pass after confirming and keeps the rotation, and Rotation
// either starts a pass from the saved sequence or sends you to Plan.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import PlanPage from './settings/PlanPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'

import { buttonIn } from '../components/sheets/top-sheet.test-util.ts'
import { setNav } from '../lib/nav.ts'
import type { NavigateFn } from '../router/location-store.ts'
import { todayISO } from '../lib/format.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import { mountTopSheet, unmountAll } from '../components/sheets/top-sheet.test-util.ts'

const routines = [
  { id: 'a', name: 'A', emoji: legacyMissingEmoji, ex: [] },
  { id: 'b', name: 'B', emoji: legacyMissingEmoji, ex: [] },
]
const baseS = (
  over: Partial<import('../lib/domain-types.ts').AppState>,
): import('../lib/domain-types.ts').AppState => ({
  unit: 'kg',
  lang: 'en',
  weekStart: 1,
  theme: 'dark',
  accent: 'lime',
  restSec: 90,
  workoutView: 'cards',
  wc: {},
  reminder: { on: false, time: '08:00', tz: null },
  effort: null,
  routines,
  week: {},
  dayPlan: {},
  workouts: [],
  bodyweight: [],
  exWeights: {},
  customEx: [],
  equipProfiles: [],
  activeEquipId: null,
  gymCards: [],
  favEx: [],
  exNotes: {},
  barWeights: {},
  queue: null,
  rotation: null,
  scheduleMode: null,
  active: null,
  ...over,
})

const mounted: TestRoot[] = []
let nav: ReturnType<typeof vi.fn<NavigateFn>>
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  nav = vi.fn<NavigateFn>()
  setNav(nav)
})
afterEach(() => {
  unmountAll(mounted)
  interact(() => root.unmount())
  host.remove()
})

const mount = (over: Partial<import('../lib/domain-types.ts').AppState> = {}) => {
  setSettingsProfile(baseS(over))
  interact(() => root.render(() => <PlanPage />))
}
// the two-option Segmented rendered by the How you train row
const seg = () =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].filter((b) =>
    ['Fixed Week', 'Rotation'].includes(b.textContent),
  )
const pick = (label: string) =>
  interact(() =>
    requiredTestValue(seg().find((b) => b.textContent === label)).dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    ),
  )
const selected = () => seg().find((b) => b.className.includes('on'))?.textContent
const buildRow = () =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Build your loop in Plan'))

describe('Settings — How you train (Plan & schedule)', () => {
  it('selects Fixed Week without a usable queue, Rotation with one this app manages', () => {
    mount()
    expect(selected()).toBe('Fixed Week')
    mount({
      queue: { ids: ['a', 'b'], since: Date.now(), startsOn: todayISO(), label: 'Rotation', rotationId: 'r1' },
      rotation: { id: 'r1', sequence: ['a', 'b'], label: 'Rotation' },
    })
    expect(selected()).toBe('Rotation')
  })

  it('a malformed queue selects Fixed Week, never Rotation', () => {
    mount({ queue: { label: '', startsOn: '', ids: ['gone'], since: Date.now() } })
    expect(selected()).toBe('Fixed Week')
  })

  it('Rotation stays selected on S.scheduleMode alone, with no live queue at all', () => {
    mount({ scheduleMode: 'rotation' })
    expect(selected()).toBe('Rotation')
  })

  it('a planner-written queue makes How you train read-only text, not a control to flip', () => {
    // No rotationId, and no S.rotation to match it against — this app does not own the queue.
    mount({ queue: { ids: ['a', 'b'], since: Date.now(), startsOn: todayISO(), label: 'US W1' } })
    expect(seg()).toEqual([])
    expect(host.textContent).toContain('Externally managed')
  })

  it('Fixed Week asks first, then drops the pass, sweeps its future pins, and keeps the sequence', () => {
    mount({
      queue: { ids: ['a', 'b'], since: Date.now(), startsOn: todayISO(), label: 'Rotation', rotationId: 'r1' },
      rotation: { id: 'r1', sequence: ['a', 'b'], label: 'Rotation' },
      week: { 1: ['a'] },
      // a pin dated today names a session the dropped pass no longer has to give — left as a
      // plain override, history.ts would otherwise read it as a routine choice nobody made
      dayPlan: { [todayISO()]: 'a', '2020-01-01': 'b' },
    })
    pick('Fixed Week')
    expect(useStore.getState().S.queue).not.toBe(null) // nothing happens before the confirmation
    const dialog = mountTopSheet(mounted)
    expect(dialog.querySelector('h3')?.textContent).toBe('Back to a fixed week?')
    interact(() => requiredTestValue(buttonIn(dialog, 'Use Fixed Week')).click())
    dialog.remove()
    expect(useStore.getState().S.queue).toBe(null)
    expect(useStore.getState().S.scheduleMode).toBe('week')
    expect(requiredTestValue(useStore.getState().S.rotation).sequence).toEqual(['a', 'b'])
    expect(useStore.getState().S.week).toEqual({ 1: ['a'] })
    expect(useStore.getState().S.dayPlan).toEqual({ '2020-01-01': 'b' }) // today's pin swept; the past one is not this pass's business
  })

  it('Fixed Week with nothing running switches at once, as on Plan', () => {
    mount({ scheduleMode: 'rotation' })
    pick('Fixed Week')
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useStore.getState().S.scheduleMode).toBe('week')
  })

  it('Rotation starts a fresh pass from the saved sequence', () => {
    mount({ rotation: { id: 'r1', sequence: ['a', 'b'], label: 'My split' } })
    pick('Rotation')
    expect(requiredTestValue(useStore.getState().S.queue).ids).toEqual(['a', 'b'])
    expect(requiredTestValue(useStore.getState().S.queue).rotationId).toBe('r1')
    expect(requiredTestValue(useStore.getState().S.queue).startsOn).toBe(todayISO())
    expect(useStore.getState().S.scheduleMode).toBe('rotation')
    expect(nav).not.toHaveBeenCalled()
  })

  it('Rotation with nothing saved stays selected and stays here, with a row that leads to Plan', () => {
    mount()
    expect(buildRow()).toBeUndefined()
    pick('Rotation')
    expect(useStore.getState().S.queue).toBe(null)
    expect(useStore.getState().S.scheduleMode).toBe('rotation')
    expect(nav).not.toHaveBeenCalled()
    interact(() => requiredTestValue(buildRow()).click())
    expect(nav).toHaveBeenCalledWith('/plan')
  })

  it('a malformed queue is not started over; the row leads to Plan, which does the recovery', () => {
    mount({
      queue: { label: '', startsOn: '', ids: ['gone'], since: Date.now() },
      rotation: { id: 'r1', sequence: ['a'], label: 'x' },
    })
    pick('Rotation')
    expect(requiredTestValue(useStore.getState().S.queue).ids).toEqual(['gone']) // untouched: Plan does the recovery
    expect(nav).not.toHaveBeenCalled()
    expect(buildRow()).toBeTruthy()
  })

  it('no row to Plan while a loop is running', () => {
    mount({
      queue: { startsOn: '', label: '', ids: ['a', 'b'], since: Date.now(), rotationId: 'r1' },
      rotation: { id: 'r1', sequence: ['a', 'b'], label: 'x' },
    })
    expect(buildRow()).toBeUndefined()
  })
})
