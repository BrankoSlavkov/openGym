/** @jsxImportSource @solidjs/web */
import { legacyProfileFixture, legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Issue #142: routines were stuck in the order they were created. `S.routines` is the single
// order every screen reads — Plan, the Start screen, the day-assignment sheets — so moving one
// here moves it everywhere. Since v1.3.11 the order changes in the Routines view's Edit mode,
// like on an iPhone: a handle to drag (or to move with the arrow keys) and a red minus that
// deletes behind a confirmation. No ▲▼ on every row any more.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import Plan from './Plan.solid.tsx'

const nav = vi.fn()
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (...a: unknown[]) => nav(...a) }))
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

import { confirmSheet } from '../components/sheets/ConfirmSheet.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const routine = (id: string, name: string) => ({ id, name, emoji: legacyMissingEmoji, ex: [{ id: '0025' }] })
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  localStorage.setItem('gym_plan_view', 'routines')
  vi.mocked(confirmSheet).mockClear()
  nav.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines: [routine('a', 'Push A'), routine('b', 'Pull A'), routine('c', 'Legs A')],
      week: { 1: ['b'] },
      dayPlan: {},
    }),
    user: null,
  }))
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  localStorage.removeItem('gym_plan_view')
})

const mount = () => interact(() => root.render(() => <Plan />))
const rows = () => [...host.querySelectorAll<HTMLElement>('.plan-routines .plan-routine')]
const names = () => rows().map((e) => requiredTestValue(e.querySelector('.tt')).textContent)
const stored = () => useStore.getState().S.routines.map((r) => r.name)
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === text)
const click = (el: { dispatchEvent: (arg0: MouseEvent) => void }) =>
  interact(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
const handles = () => [...host.querySelectorAll<HTMLElement>('[data-reorder-handle]')]
const edit = () => click(requiredTestValue(button('Edit')))
// happy-dom lays nothing out: give the rows 60px each, 68px apart (an 8px gap).
const layOut = () =>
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
const pointer = (el: { dispatchEvent: (arg0: PointerEvent) => void }, type: string, y: number) =>
  interact(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientY: y }))
  })

describe('routine order', () => {
  it('shows no move buttons outside Edit, and the days a routine is on', () => {
    void mount()
    expect(names()).toEqual(['Push A', 'Pull A', 'Legs A'])
    expect(host.querySelector('button[aria-label="Move up"]')).toBe(null)
    expect(host.querySelector('button[aria-label="Move down"]')).toBe(null)
    expect(handles()).toEqual([])
    expect(requiredTestValue(rows()[1].querySelector('.ss')).textContent).toBe('1 exercise · Mo')
  })

  it('Edit shows a handle and a delete button per row; tapping a row then opens nothing', () => {
    void mount()
    edit()
    expect(handles().length).toBe(3)
    // each named for its routine, so a screen reader can tell three of them apart
    expect([...host.querySelectorAll<HTMLElement>('.plan-minus')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Delete Push A',
      'Delete Pull A',
      'Delete Legs A',
    ])
    expect(handles().map((b) => b.getAttribute('aria-label'))).toEqual(['Move Push A', 'Move Pull A', 'Move Legs A'])
    expect(host.textContent).toContain('Drag to reorder. Tap the minus to delete.')
    click(rows()[0])
    expect(nav).not.toHaveBeenCalled()
    click(requiredTestValue(button('Done')))
    expect(handles()).toEqual([])
  })

  it('moves a routine with the arrow keys on its handle, and the stored order follows', () => {
    void mount()
    edit()
    interact(() => {
      handles()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(stored()).toEqual(['Pull A', 'Push A', 'Legs A'])
    expect(names()).toEqual(['Pull A', 'Push A', 'Legs A'])
    // the ends cannot go further
    interact(() => {
      handles()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    })
    interact(() => {
      handles()[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    expect(stored()).toEqual(['Pull A', 'Push A', 'Legs A'])
  })

  it('drags a routine by its handle to a new place', () => {
    void mount()
    edit()
    layOut()
    const h = handles()[0]
    pointer(h, 'pointerdown', 30)
    pointer(h, 'pointermove', 100)
    // while held, the row follows and the one it passed slides up into the gap
    expect(rows()[0].style.transform).toBe('translateY(70px)')
    expect(rows()[1].style.transform).toBe('translateY(-68px)')
    pointer(h, 'pointermove', 170)
    pointer(h, 'pointerup', 170)
    expect(stored()).toEqual(['Pull A', 'Legs A', 'Push A'])
    expect(rows()[0].style.transform).toBe('')
  })

  it('a drag that ends where it started changes nothing, and a cancelled one neither', () => {
    void mount()
    edit()
    layOut()
    const h = handles()[1]
    pointer(h, 'pointerdown', 98)
    pointer(h, 'pointermove', 110)
    pointer(h, 'pointerup', 110)
    expect(stored()).toEqual(['Push A', 'Pull A', 'Legs A'])
    pointer(h, 'pointerdown', 98)
    pointer(h, 'pointermove', 200)
    pointer(h, 'pointercancel', 200)
    expect(stored()).toEqual(['Push A', 'Pull A', 'Legs A'])
  })

  // v1.3.11: an Undo in place of the confirmation, the same as the row's swipe (Plan.swipe.test.tsx).
  it('the red minus deletes at once, routine, days and all, and Undo puts it all back', () => {
    void mount()
    edit()
    const week = useStore.getState().S.week
    click(requiredTestValue(rows()[1].querySelector('button[aria-label="Delete Pull A"]')))
    expect(confirmSheet).not.toHaveBeenCalled()
    expect(stored()).toEqual(['Push A', 'Legs A'])
    expect(useStore.getState().S.week).toEqual({})
    expect(useUI.getState().toastMsg).toBe('“Pull A” gone.')
    interact(() => useUI.getState().runToastAction())
    expect(stored()).toEqual(['Push A', 'Pull A', 'Legs A'])
    expect(useStore.getState().S.week).toEqual(week)
  })

  it('leaves the handle out when there is nothing to reorder', () => {
    useStore.setState((s) => ({
      S: legacyProfileFixture({ ...requiredTestValue(s.S), routines: [routine('a', 'Only one')] }),
    }))
    void mount()
    edit()
    expect(handles()).toEqual([])
    expect(host.querySelector('.plan-minus')).toBeTruthy()
  })

  it('New routine sits at the top and opens the editor on the new routine', () => {
    void mount()
    const add = button('New routine')
    expect(requiredTestValue(add).compareDocumentPosition(rows()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    click(requiredTestValue(add))
    const created = useStore.getState().S.routines.at(-1)
    expect(requiredTestValue(created).name).toBe('New routine')
    expect(nav).toHaveBeenCalledWith('/plan/r/' + requiredTestValue(created).id)
  })
})
