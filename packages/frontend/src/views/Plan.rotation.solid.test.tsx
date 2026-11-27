/** @jsxImportSource @solidjs/web */
import { rectFixture } from './dom.test-util.ts'
import { menuItemsOf } from '../lib/menu-items.ts'
import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Plan → Schedule since v1.3.11: ONE "How you train: Fixed Week | Rotation" control (the same
// switch and keys as Settings, lib/rotation.js chooseRotation / chooseFixedWeek). Fixed Week shows
// the weekdays; Rotation shows the loop (add, Edit to reorder and remove, Start the loop over),
// with the weekdays that still hold a routine beside it. An externally written queue is read-only
// until adopted, and a malformed one offers recovery.
import appCss from 'virtual:opengym-selector-css'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    nav: null as null | import('vite-plus/test').Mock<(...args: unknown[]) => unknown>,
    snapshot: () => ({
      S: state.S,
      update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
        const next = structuredClone(state.S)
        mut(requiredTestValue(next))
        state.S = next
      },
      config: {},
      user: null,
    }),
  }

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) =>
    selector ? selector(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = mocks.snapshot
  useStore.select = (sel: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => sel(mocks.snapshot())
  return { useStore }
})
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (...a: unknown[]) => mocks.nav?.(...a) }))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  dayAssignSheet: vi.fn(),
  starterPlanSheet: vi.fn(),
}))
vi.mock('../components/sheets/MenuSheet.solid.tsx', async (orig) => ({ ...(await orig<object>()), menuSheet: vi.fn() }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', async (orig) => ({
  ...(await orig<object>()),
  confirmSheet: vi.fn(),
}))
vi.mock('../components/sheets/plan-file.ts', async (orig) => ({
  ...(await orig<object>()),
  planHasRoutines: () => true,
  exportPlanFile: vi.fn(),
  importPlanFile: vi.fn(),
}))
vi.mock('./plan/react-plan-parts.ts', async (orig) => ({ ...(await orig<object>()), printWholePlan: vi.fn() }))
vi.mock('../lib/demo.ts', () => ({ DEMO: false }))
vi.mock('../lib/coach.ts', () => ({ coachAvailable: () => false }))

import Plan from './Plan.solid.tsx'
import { menuSheet } from '../components/sheets/MenuSheet.solid.tsx'
import { confirmSheet } from '../components/sheets/ConfirmSheet.solid.tsx'
import { todayISO, isoOf, fmtDate } from '../lib/format.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const routines = [
  { id: 'a', name: 'A', emoji: legacyMissingEmoji, ex: [{ id: '0025' }] },
  { id: 'b', name: 'B', emoji: legacyMissingEmoji, ex: [{ id: '0025' }] },
  { id: 'c', name: 'C', emoji: legacyMissingEmoji, ex: [{ id: '0025' }] },
]
const live = (over: { rotationId?: string; since?: number; ids?: string[]; startsOn?: string } = {}) => ({
  ids: ['a', 'b'],
  since: Date.now() - 86400000,
  startsOn: todayISO(),
  label: 'My split',
  ...over,
})
const saved = { id: 'r1', sequence: ['a', 'b'], label: 'My split' }
const baseS = (over: Partial<import('../lib/domain-types.ts').AppState>) => ({
  routines,
  week: { 1: ['c'] },
  dayPlan: {},
  workouts: [],
  queue: null,
  rotation: null,
  scheduleMode: null,
  ...over,
})

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  localStorage.removeItem('gym_plan_view')
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  vi.mocked(menuSheet).mockClear()
  vi.mocked(confirmSheet).mockClear()
  mocks.nav = vi.fn()
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

// the mocked store is not reactive: re-mount to see a write render
const mount = (over: Partial<import('../lib/domain-types.ts').AppState> = {}) => {
  mocks.S = baseS(over)
  void interact(() => root.render(() => <Plan />))
}
const remount = () => {
  interact(() => root.unmount())
  root = mountRoot(host)
  interact(() => root.render(() => <Plan />))
}
const rows = () => [...host.querySelectorAll<HTMLElement>('.rotation-row')]
const names = () => rows().map((r) => requiredTestValue(r.querySelector<HTMLElement>('.tt')).textContent)
const click = (el: HTMLElement | null | undefined) =>
  interact(() => requiredTestValue(el).dispatchEvent(new MouseEvent('click', { bubbles: true })))
const byLabel = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent.trim() === label,
  )
const modeButtons = () => [...host.querySelectorAll<HTMLButtonElement>('.plan-mode .seg button')]
const pickMode = (label: string) => click(modeButtons().find((b) => b.textContent === label))
const selectedMode = () => modeButtons().find((b) => b.className.includes('on'))?.textContent
const headings = () =>
  [...host.querySelectorAll<HTMLElement>('h4.sec')].map((h) => requiredTestValue(h.firstChild).textContent)
const subtitle = () => requiredTestValue(host.querySelector<HTMLElement>('.hdr .sub')).textContent

describe('Plan — How you train', () => {
  it('nothing saved: Fixed Week with the weekdays, and no rotation buttons of its own', () => {
    mount()
    expect(selectedMode()).toBe('Fixed Week')
    expect(headings()).toContain('This week')
    expect(subtitle()).toBe('Your weekly routine')
    expect(rows()).toEqual([])
    // the old duplicate controls are gone: the mode control is the one way in and out
    expect(byLabel('Build a rotation instead')).toBeUndefined()
    expect(byLabel('Cancel')).toBeUndefined()
  })

  it('Rotation with nothing saved holds the choice and shows an empty loop instead of the week', () => {
    mount()
    void pickMode('Rotation')
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('rotation')
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    void remount()
    expect(selectedMode()).toBe('Rotation')
    expect(headings()).toContain('The loop')
    expect(headings()).not.toContain('This week')
    expect(host.textContent).toContain('No rotation yet.')
    // the subtitle stops saying "weekly" once you train in a loop
    expect(subtitle()).toBe('Your routines in a loop')
  })

  it('the loop header can wrap so Add never runs off a 320 px screen', async () => {
    mount({ scheduleMode: 'rotation' })
    const acts = host.querySelector<HTMLElement>('.rotation .plan-sec-h > .plan-sec-acts')
    expect(acts).toBeTruthy()
    expect(
      requiredTestValue(acts).querySelector<HTMLButtonElement>('button[aria-label="Add routine to the rotation"]'),
    ).toBeTruthy()
    const { readFileSync: _readFileSync } = await import('node:fs')
    const css = appCss
    expect(css).toMatch(/^\.plan-sec-h\{[^}]*flex-wrap:wrap/m)
    expect(css).toMatch(/^\.plan-sec-h>\.plan-sec-acts\{[^}]*margin-inline-start:auto/m)
  })

  it('back to Fixed Week with nothing running needs no confirmation', () => {
    mount({ scheduleMode: 'rotation' })
    void pickMode('Fixed Week')
    expect(confirmSheet).not.toHaveBeenCalled()
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('week')
  })

  it('Rotation starts a pass from a saved loop', () => {
    mount({ rotation: saved })
    void pickMode('Rotation')
    expect(requiredTestValue(mocks.S).queue).toMatchObject({ ids: ['a', 'b'], rotationId: 'r1', startsOn: todayISO() })
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('rotation')
  })

  it('leaving a running loop asks first, then keeps the loop and the weekdays', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: saved, dayPlan: { [todayISO()]: 'a' } })
    expect(selectedMode()).toBe('Rotation')
    void pickMode('Fixed Week')
    expect(requiredTestValue(mocks.S).queue).not.toBe(null)
    expect(confirmSheet).toHaveBeenCalledTimes(1)
    void interact(() => requiredTestValue(vi.mocked(confirmSheet).mock.calls[0][0].onConfirm)())
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('week')
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['a', 'b'])
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['c'] })
    expect(requiredTestValue(mocks.S).dayPlan).toEqual({})
  })
})

describe('Plan — the loop', () => {
  it('lists the live pass in order with its state, and keeps the weekdays that hold a routine', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: saved })
    expect(names()).toEqual(['A', 'B'])
    expect(rows().map((r) => requiredTestValue(r.querySelector<HTMLElement>('.ss')).textContent)).toEqual([
      'Up next',
      'Later',
    ])
    expect(requiredTestValue(rows()[0].querySelector<HTMLElement>('.plan-order')).className).toContain('next')
    expect(host.textContent).toContain('0 of 2 done this round.')
    // week[1] = ['c'] rides along beside the pass (effectiveRoutineIds), so it stays in sight
    expect(headings()).toContain('Also on fixed days')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.plan-day[data-day="1"] .tt')).textContent).toBe('C')
    expect(host.querySelectorAll<HTMLElement>('.plan-day').length).toBe(1)
  })

  it('a weekday shows only what the loop does not have, and a day with nothing else is left out', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: saved, week: { 1: ['a', 'c'], 3: ['b'], 5: ['a'] } })
    expect(headings()).toContain('Also on fixed days')
    expect([...host.querySelectorAll<HTMLElement>('.plan-day')].map((d) => d.dataset.day)).toEqual(['1'])
    expect(requiredTestValue(host.querySelector<HTMLElement>('.plan-day[data-day="1"] .tt')).textContent).toBe('C')
    void remount()
    mount({ queue: live({ rotationId: 'r1' }), rotation: saved, week: { 3: ['b'], 5: ['a'] } })
    expect(headings()).not.toContain('Also on fixed days')
    expect(host.querySelectorAll<HTMLElement>('.plan-day').length).toBe(0)
  })

  it('a session done this round reads Done and moves Up next along', () => {
    const since = Date.now() - 86400000
    mount({
      queue: live({ since, rotationId: 'r1' }),
      rotation: saved,
      workouts: [
        {
          id: 'w1',
          d: todayISO(),
          start: Date.now() - 1000,
          routineIds: ['a'],
          routineId: 'a',
          name: 'A',
          entries: [],
        },
      ],
    })
    expect(rows().map((r) => requiredTestValue(r.querySelector<HTMLElement>('.ss')).textContent)).toEqual([
      'Done',
      'Up next',
    ])
    expect(host.textContent).toContain('1 of 2 done this round.')
  })

  it('adding offers a rest day and every routine, the ones in the loop already as a repeat (#536)', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: saved })
    void click(byLabel('Add routine to the rotation'))
    const items = menuItemsOf(vi.mocked(menuSheet).mock.calls[0][0])
    expect(requiredTestValue(items).map((i) => requiredTestValue(i).label)).toEqual(['Rest day', 'A', 'B', 'C'])
    expect(requiredTestValue(requiredTestValue(items)[1]).sub).toMatch(/adds it again/)
    expect(requiredTestValue(requiredTestValue(items)[3]).sub).toBeUndefined()
    void interact(() => requiredTestValue(items[3].onClick)())
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['a', 'b', 'c'])
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['a', 'b', 'c'])
  })

  it('Edit reveals the handles; moving one reorders without restarting the pass', () => {
    const since = Date.now() - 86400000
    mount({ queue: live({ since, rotationId: 'r1' }), rotation: saved })
    expect(host.querySelector<HTMLElement>('[data-reorder-handle]')).toBe(null)
    void click(byLabel('Edit'))
    const handle = rows()[0].querySelector<HTMLElement>('[data-reorder-handle]')
    interact(() => {
      requiredTestValue(handle).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['b', 'a'])
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).since).toBe(since)
  })

  it('a drag on the handle reorders the loop too', () => {
    mount({
      queue: live({ ids: ['a', 'b', 'c'], rotationId: 'r1' }),
      rotation: { ...saved, sequence: ['a', 'b', 'c'] },
    })
    void click(byLabel('Edit'))
    rows().forEach((row, i) => {
      row.getBoundingClientRect = () => ({
        top: i * 68,
        bottom: i * 68 + 60,
        height: 60,
        left: 0,
        right: 300,
        width: 300,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
    })
    const h = rows()[2].querySelector<HTMLElement>('[data-reorder-handle]')
    const fire = (type: string, y: number) =>
      interact(() => {
        requiredTestValue(h).dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerId: 7, button: 0, clientY: y }),
        )
      })
    fire('pointerdown', 166)
    fire('pointermove', 20)
    fire('pointerup', 20)
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['c', 'a', 'b'])
  })

  it('removing the last routine keeps Rotation with an empty loop, ready for another routine', () => {
    mount({ queue: live({ ids: ['a'], rotationId: 'r1' }), rotation: { id: 'r1', sequence: ['a'], label: 'My split' } })
    void click(byLabel('Edit'))
    const minus = rows()[0].querySelector<HTMLElement>('.plan-minus')
    expect(requiredTestValue(minus).getAttribute('aria-label')).toBe(
      'Remove ' + requiredTestValue(routines.find((r) => r.id === 'a')).name,
    ) // named for its routine
    expect(host.textContent).toContain('Drag to reorder. Tap the minus to take one out.')
    void click(minus)
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    expect(requiredTestValue(mocks.S).rotation).toEqual({ id: 'r1', sequence: [], label: 'My split' })
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('rotation')
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['c'] })
    void remount()
    expect(selectedMode()).toBe('Rotation')
    expect(host.textContent).toContain('No rotation yet.')
    // swapping the only routine: add another one back in, same rotation id
    void click(byLabel('Add routine to the rotation'))
    void interact(() =>
      requiredTestValue(
        requiredTestValue(
          menuItemsOf(requiredTestValue(vi.mocked(menuSheet).mock.calls.at(-1))[0]).find((item) => item.label === 'B'),
        ).onClick,
      )(),
    )
    expect(requiredTestValue(mocks.S).rotation).toMatchObject({ id: 'r1', sequence: ['b'] })
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['b'])
  })

  it('a loop built here saves no name of its own, so it follows the language on screen', () => {
    mount({ scheduleMode: 'rotation' })
    void click(byLabel('Add routine to the rotation'))
    void interact(() =>
      requiredTestValue(
        requiredTestValue(
          menuItemsOf(requiredTestValue(vi.mocked(menuSheet).mock.calls.at(-1))[0]).find((item) => item.label === 'A'),
        ).onClick,
      )(),
    )
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['a'])
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).label).toBe('')
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).label).toBe('')
  })

  it('Start the loop over rewinds the current round, strictly from now', () => {
    mount({
      queue: live({ since: Date.now() - 5 * 86400000, startsOn: '2026-09-01', rotationId: 'r1' }),
      rotation: saved,
    })
    void click(byLabel('Start the loop over'))
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).startsOn).toBe(todayISO())
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['a', 'b'])
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).strict).toBe(true)
  })

  it('a round waiting on its first day ends its sentence before the hint', () => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    const tomorrow = isoOf(d)
    mount({ queue: live({ startsOn: tomorrow, rotationId: 'r1' }), rotation: saved })
    expect(requiredTestValue(host.querySelector<HTMLElement>('.rotation .sect-f')).textContent).toBe(
      'Next round starts ' + fmtDate(tomorrow, true) + '. Trained out of order? Just pick another routine on Home.',
    )
  })

  it('a saved loop with no round running offers Start the loop', () => {
    mount({ rotation: saved, scheduleMode: 'rotation' })
    expect(names()).toEqual(['A', 'B'])
    expect(byLabel('Start the loop over')).toBeUndefined()
    void click(byLabel('Start the loop'))
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['a', 'b'])
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).rotationId).toBe('r1')
  })
})

describe('Plan — someone else’s queue, and a broken one', () => {
  it('an externally written pass is locked: no mode control, no edits, adoption behind a confirm', () => {
    mount({ queue: live(), scheduleMode: 'rotation' }) // no rotationId, no rotation
    expect(modeButtons()).toEqual([])
    expect(requiredTestValue(host.querySelector<HTMLElement>('.plan-mode')).textContent).toContain('Externally managed')
    expect(byLabel('Build a rotation instead')).toBeUndefined()
    expect(byLabel('Edit')).toBeUndefined()
    expect(byLabel('Add routine to the rotation')).toBeUndefined()
    expect(rows()[0].querySelectorAll<HTMLButtonElement>('button').length).toBe(0)
    expect(headings()).toContain('Also on fixed days')
    void click(byLabel('Use this rotation'))
    expect(requiredTestValue(mocks.S).rotation).toBe(null) // not adopted yet — waiting on the confirm
    void interact(() => requiredTestValue(requiredTestValue(vi.mocked(confirmSheet).mock.calls.at(-1))[0].onConfirm)())
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['a', 'b'])
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).rotationId).toBe(
      requiredTestValue(requiredTestValue(mocks.S).rotation).id,
    )
    // Adopting drops the planner's name ("My split"): refillAfter would otherwise repeat it on
    // every pass this app generates on its own. It saves no name at all, so Home shows the word
    // in whatever language is on screen (QA 2026-10-06: a saved 'Rotation' stayed English).
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).label).toBe('')
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).label).toBe('')
    void remount()
    expect(host.textContent).not.toContain('Externally managed')
    expect(selectedMode()).toBe('Rotation')
  })

  it('adopting a coach queue over a different loop of your own says the loop gets replaced', () => {
    mount({
      queue: live({ ids: ['b', 'c'] }),
      rotation: { id: 'r0', sequence: ['a', 'b'], label: 'Mine' },
      scheduleMode: 'rotation',
    })
    void click(byLabel('Use this rotation'))
    expect(requiredTestValue(vi.mocked(confirmSheet).mock.calls.at(-1))[0].message).toMatch(
      / Your own loop gets replaced\.$/,
    )
    // the same sessions in the same order: nothing of yours is lost, nothing to warn about
    mount({
      queue: live({ ids: ['a', 'b'] }),
      rotation: { id: 'r0', sequence: ['a', 'b'], label: 'Mine' },
      scheduleMode: 'rotation',
    })
    void click(byLabel('Use this rotation'))
    expect(requiredTestValue(vi.mocked(confirmSheet).mock.calls.at(-1))[0].message).not.toContain('Your own loop')
  })

  it('a malformed queue offers recovery instead of a loop full of nothing', () => {
    mount({ queue: { label: '', startsOn: '', ids: ['gone'], since: Date.now() } })
    expect(host.textContent).toContain('This rotation couldn’t be read')
    void click(byLabel('Discard it'))
    expect(requiredTestValue(mocks.S).queue).toBe(null)
  })

  it('Discard it leaves a clear way back in: Rotation starts the saved loop again', () => {
    mount({
      queue: { label: '', startsOn: '', ids: ['gone'], since: Date.now() },
      rotation: saved,
      scheduleMode: 'rotation',
    })
    void click(byLabel('Discard it'))
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('week')
    void remount()
    expect(headings()).toContain('This week')
    void pickMode('Rotation')
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['a', 'b'])
  })

  it('every routine in the loop deleted still leaves a way back in, not a locked editor', () => {
    mount({
      routines: [],
      queue: { label: '', startsOn: '', ids: ['a', 'b'], since: Date.now() },
      rotation: saved,
      scheduleMode: 'rotation',
    })
    expect(host.textContent).toContain('This rotation couldn’t be read')
    void click(byLabel('Discard it'))
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('week')
    void remount()
    // nothing in the saved loop survives, so Rotation only holds the choice: a fresh build
    void pickMode('Rotation')
    expect(requiredTestValue(mocks.S).queue).toBe(null)
    expect(requiredTestValue(mocks.S).scheduleMode).toBe('rotation')
  })
})

describe('Plan — Schedule extras', () => {
  it('links to the weekly muscle volume in Stats', () => {
    mount()
    void click(byLabel('Weekly muscle volume') || [...host.querySelectorAll<HTMLButtonElement>('.plan-link button')][0])
    expect(mocks.nav).toHaveBeenCalledWith('/stats?focus=weekly-volume')
  })

  it('has no volume link before there is a routine (Stats has no card to show then)', () => {
    mount({ routines: [], week: {} })
    expect(host.querySelector<HTMLElement>('.plan-link')).toBe(null)
  })

  it('switches to Routines and remembers it for next time', () => {
    mount()
    const seg = (label: string) =>
      [...host.querySelectorAll<HTMLButtonElement>('.plan-views button')].find((b) => b.textContent === label)
    void click(seg('Routines'))
    expect(localStorage.getItem('gym_plan_view')).toBe('routines')
    expect(host.querySelector<HTMLElement>('.plan-mode')).toBe(null)
    expect(host.querySelector<HTMLElement>('.plan-routines')).toBeTruthy()
    void interact(() => root.unmount())
    root = mountRoot(host)
    void interact(() => root.render(() => <Plan />))
    expect(requiredTestValue(seg('Routines')).className).toContain('on')
    void click(seg('Schedule'))
    expect(localStorage.getItem('gym_plan_view')).toBe('schedule')
    expect(host.querySelector<HTMLElement>('.plan-mode')).toBeTruthy()
  })

  it('one Plan menu holds share, print, import, the starter plans and the programmes', () => {
    mount()
    void click(byLabel('Plan options'))
    const items = menuItemsOf(requiredTestValue(vi.mocked(menuSheet).mock.calls.at(-1))[0])
    expect(items.map((i) => requiredTestValue(i).label)).toEqual([
      'Export plan file',
      'Print / Save as PDF',
      'Import a plan file',
      'Load starter plan',
      'Routine from a past workout',
      'Programmes',
    ])
    // #1010: off until there is a workout to start from.
    expect(requiredTestValue(items.find((i) => i && i.label === 'Routine from a past workout')).disabled).toBe(
      !(requiredTestValue(mocks.S).workouts || []).length,
    )
  })
})

// #536: a loop with rest days and a routine more than once. The editor shows the whole saved loop;
// the running segment carries the states, a rest is a row of its own.
describe('Plan — rest days and repeats in the loop (#536)', () => {
  it('a routine already in the loop goes in again, and the loop runs as segments', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: saved })
    void click(byLabel('Add routine to the rotation'))
    void interact(() =>
      requiredTestValue(
        requiredTestValue(menuItemsOf(vi.mocked(menuSheet).mock.calls[0][0]).find((item) => item.label === 'A'))
          .onClick,
      )(),
    )
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['a', 'b', 'a'])
    expect(requiredTestValue(requiredTestValue(mocks.S).queue).ids).toEqual(['a', 'b'])
    void remount()
    expect(names()).toEqual(['A', 'B', 'A'])
  })

  it('a rest day is a row of its own, and the running segment has the states', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: { ...saved, sequence: ['a', 'b', 'rest', 'c'], at: 0 } })
    expect(names()).toEqual(['A', 'B', 'Rest day', 'C'])
    const ss = rows().map((r) => requiredTestValue(r.querySelector<HTMLElement>('.ss')).textContent)
    expect(ss[0]).toBe('Up next')
    expect(ss[2]).toBe('A day off before the next one')
    expect(rows()[2].className).toContain('is-rest')
  })

  it('taking out one of two places takes out only that one', () => {
    mount({ queue: live({ rotationId: 'r1' }), rotation: { ...saved, sequence: ['a', 'b', 'a', 'rest'], at: 0 } })
    void click(byLabel('Edit'))
    // A routine that is in the loop twice says its place, so the two buttons differ (P4).
    expect(
      [...host.querySelectorAll<HTMLButtonElement>('button.plan-minus')].map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Remove 1. A', 'Remove B', 'Remove 3. A', 'Remove Rest day'])
    void click(host.querySelector<HTMLButtonElement>('button.plan-minus[aria-label="Remove 1. A"]')) // the first one
    expect(requiredTestValue(requiredTestValue(mocks.S).rotation).sequence).toEqual(['b', 'a', 'rest'])
  })

  it('while a rest runs, the loop says so', () => {
    const tomorrow = isoOf(new Date(Date.now() + 86400000))
    mount({
      queue: live({ rotationId: 'r1', ids: ['c'], startsOn: tomorrow }),
      rotation: { ...saved, sequence: ['a', 'b', 'rest', 'c'], at: 3 },
    })
    expect(host.textContent).toContain('Rest day. The loop goes on ' + fmtDate(tomorrow, true) + '.')
  })
})
