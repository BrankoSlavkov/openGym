/** @jsxImportSource @solidjs/web */
import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Swipe actions on Plan (v1.3.11). The routines list: toward the start deletes with an Undo (no
// confirm), toward the end duplicates. The loop: toward the start takes the routine out, with an
// Undo, and nothing on the other side. Weekday rows do not swipe. The rows stay keyboard buttons.
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { closeOpenRow } from '../lib/swipe-row-core.ts'
import { restoreRoutine, routineSnapshot, deleteRoutine } from '../lib/routines.ts'
import Plan from './Plan.solid.tsx'
import { deleteRoutineWithUndo, takeOutOfLoop } from './plan/plan-undo.ts'
import { chooseFixedWeek, saveRotation, scheduleModeOf } from '../lib/rotation.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const nav = vi.fn()
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (...a: unknown[]) => nav(...a) }))
vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(), appBase: () => '/' }))
const confirmSheet = vi.hoisted(() => vi.fn())
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  dayAssignSheet: vi.fn(),
  starterPlanSheet: vi.fn(),
}))
vi.mock('../components/sheets/MenuSheet.solid.tsx', async (orig) => ({ ...(await orig<object>()), menuSheet: vi.fn() }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', async (orig) => ({ ...(await orig<object>()), confirmSheet }))
vi.mock('../components/sheets/plan-file.ts', async (orig) => ({
  ...(await orig<object>()),
  planHasRoutines: () => true,
  exportPlanFile: vi.fn(),
  importPlanFile: vi.fn(),
}))
vi.mock('./plan/react-plan-parts.ts', async (orig) => ({ ...(await orig<object>()), printWholePlan: vi.fn() }))

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const routine = (id: string, name: string) => ({ id, name, emoji: legacyMissingEmoji, ex: [{ id: '0025' }] })
let host: HTMLElementTagNameMap['div'] | null, root: TestRoot | null, widthSpy: Mock<() => number>

function mount(view: string, extra: Partial<ProfileState> = {}) {
  localStorage.setItem('gym_plan_view', view)
  const S = clone(DEF)
  Object.assign(
    S,
    {
      routines: [routine('a', 'Push A'), routine('b', 'Pull A'), routine('c', 'Legs')],
      week: { 1: ['a', 'b'], 3: ['b'], 5: ['c'] },
      dayPlan: { '2099-01-01': 'b' },
    },
    extra,
  )
  useStore.setState({ S, user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => requiredTestValue(root).render(() => <Plan />))
}
const S = () => useStore.getState().S
const swrows = () => [...requiredTestValue(host).querySelectorAll<HTMLElement>('.swrow')]
const rowOf = (name: string) => swrows().find((r) => r.querySelector<HTMLElement>('.tt')?.textContent === name)
function pointer(target: { dispatchEvent: (arg0: Event) => void }, type: string, x: number, y = 300) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y })
  interact(() => {
    target.dispatchEvent(event)
  })
}
const click = (target: { dispatchEvent: (arg0: MouseEvent) => void }) =>
  interact(() => {
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
function swipe(target: HTMLElement | undefined, x0: number, x1: number) {
  pointer(requiredTestValue(target), 'pointerdown', x0)
  pointer(requiredTestValue(target), 'pointermove', (x0 + x1) / 2)
  pointer(requiredTestValue(target), 'pointermove', x1)
  pointer(requiredTestValue(target), 'pointerup', x1)
  click(requiredTestValue(target))
  void interact(() => vi.advanceTimersByTime(800))
}
const undo = () => interact(() => useUI.getState().runToastAction())

// happy-dom 20.12+ runs Element.animate on its own clock, which fake timers do not move, so the
// row's collapse never finished: end each animation on the faked clock instead.
const fakeAnimate = () =>
  vi.spyOn(Element.prototype, 'animate').mockImplementation(function (_, o) {
    const a = { onfinish: null as (() => void) | null, cancel: () => clearTimeout(t) }
    const t = setTimeout(() => a.onfinish?.(), Number(typeof o === 'number' ? o : o?.duration) || 0)
    return a as Animation
  })

beforeEach(() => {
  vi.useFakeTimers()
  fakeAnimate()
  nav.mockClear()
  confirmSheet.mockClear()
  document.documentElement.dir = 'ltr'
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  // happy-dom lays nothing out: a phone's width, so the thresholds mean what they do there.
  widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360)
})
afterEach(() => {
  closeOpenRow(true)
  if (root) {
    void interact(() => requiredTestValue(root).unmount())
    requiredTestValue(host).remove()
    host = null
    root = null
  } // restoreRoutine's tests mount nothing
  localStorage.removeItem('gym_plan_view')
  widthSpy.mockRestore()
  vi.clearAllTimers()
  vi.useRealTimers()
  // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
  vi.mocked(Element.prototype.animate).mockRestore?.()
})

describe('the routines list', () => {
  it('rows stay keyboard buttons that open the routine, with both panes out of reach while shut', () => {
    mount('routines')
    expect(swrows()).toHaveLength(3)
    const r = requiredTestValue(rowOf('Pull A')).querySelector<HTMLElement>('.item')
    expect(requiredTestValue(r).getAttribute('role')).toBe('button')
    expect(requiredTestValue(r).tabIndex).toBe(0)
    interact(() => {
      requiredTestValue(r).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(nav).toHaveBeenLastCalledWith('/plan/r/b')
    click(requiredTestValue(requiredTestValue(rowOf('Push A')).querySelector<HTMLElement>('.item')))
    expect(nav).toHaveBeenLastCalledWith('/plan/r/a')
    const panes = requiredTestValue(rowOf('Push A')).querySelectorAll<HTMLElement>('.swpane')
    expect(panes).toHaveLength(2)
    for (const pane of panes) {
      expect(pane.getAttribute('aria-hidden')).toBe('true')
      expect(pane.hasAttribute('inert')).toBe(true)
      expect(requiredTestValue(pane.querySelector('button')).tabIndex).toBe(-1)
    }
    expect(
      requiredTestValue(requiredTestValue(rowOf('Push A')).querySelector<HTMLElement>('.swpane.cp')).textContent,
    ).toBe('Duplicate')
  })

  it('a long swipe toward the start deletes without a confirm, and Undo puts everything back', () => {
    mount('routines')
    const before = clone(S())
    swipe(rowOf('Pull A'), 330, 60)
    expect(confirmSheet).not.toHaveBeenCalled()
    expect(S().routines.map((r) => r.id)).toEqual(['a', 'c'])
    expect(S().week).toEqual({ 1: ['a'], 5: ['c'] })
    expect(S().dayPlan).toEqual({})
    expect(useUI.getState().toastMsg).toBe('“Pull A” gone.')
    expect(nav).not.toHaveBeenCalled()

    undo()
    // the same routines in the same order, the one put back without an edit time it never had
    // (stamped "now", it beat a rename an older app made offline before the swipe)
    expect(S().routines).toEqual(before.routines)
    expect(S().week).toEqual(before.week)
    expect(S().dayPlan).toEqual(before.dayPlan)
    expect(rowOf('Pull A')).toBeTruthy()
  })

  it('a long swipe toward the end duplicates right below, and stays on the list', () => {
    mount('routines')
    swipe(rowOf('Push A'), 100, 330)
    expect(S().routines.map((r) => r.name)).toEqual(['Push A', 'Push A (Copy)', 'Pull A', 'Legs'])
    const copy = S().routines[1]
    expect(copy.id).not.toBe('a')
    expect(copy.ex).toEqual(S().routines[0].ex)
    expect(S().week).toEqual({ 1: ['a', 'b'], 3: ['b'], 5: ['c'] }) // a copy is not planned anywhere
    expect(useUI.getState().toastMsg).toBe('Copied as “Push A (Copy)”.')
    expect(nav).not.toHaveBeenCalled()
  })

  it('the duplicate’s toast has its own Undo, which takes the copy away again', () => {
    mount('routines')
    swipe(rowOf('Push A'), 100, 330)
    expect(S().routines).toHaveLength(4)
    expect(useUI.getState().toastAction).toBeTruthy()
    undo()
    expect(S().routines.map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })

  it('an Undo that finds the routine already back says so instead of nothing', () => {
    mount('routines')
    interact(() => {
      deleteRoutineWithUndo('b')
    })
    const pending = useUI.getState().toastAction
    interact(() =>
      useStore.getState().update((s) => {
        s.routines.splice(1, 0, routine('b', 'Pull A'))
      }),
    ) // a sync brought it back
    interact(() => requiredTestValue(pending).run())
    expect(S().routines.map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(useUI.getState().toastMsg).toBe('It’s already back.')
  })

  it('Edit’s minus deletes the same way, with the Undo in place of the confirm', () => {
    mount('routines')
    click(requiredTestValue(requiredTestValue(host).querySelector<HTMLElement>('.plan-textbtn')))
    click(
      requiredTestValue(requiredTestValue(host).querySelector<HTMLButtonElement>('button[aria-label="Delete Legs"]')),
    )
    expect(confirmSheet).not.toHaveBeenCalled()
    expect(S().routines.map((r) => r.id)).toEqual(['a', 'b'])
    undo()
    expect(S().routines.map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(S().week[5]).toEqual(['c'])
  })

  it('is a plain list with the setting off', () => {
    mount('routines', { wc: { ...DEF.wc, swipeSets: false } })
    expect(swrows()).toHaveLength(0)
    expect(requiredTestValue(host).querySelectorAll<HTMLElement>('.item.plan-routine')).toHaveLength(3)
  })
})

describe('the loop', () => {
  const loop = {
    rotation: { id: 'rot', sequence: ['a', 'b', 'c'], label: 'My loop' },
    queue: { ids: ['a', 'b', 'c'], since: 1, startsOn: '2026-10-01', label: 'My loop', rotationId: 'rot' },
    scheduleMode: 'rotation' as const,
    week: {},
    dayPlan: { '2099-01-01': 'b' },
  }

  it('a swipe toward the start takes the routine out, and Undo puts the loop and its pin back', () => {
    mount('schedule', clone(loop))
    expect(swrows()).toHaveLength(3)
    // remove-only: no copy pane, and a swipe toward the end does nothing
    expect(requiredTestValue(rowOf('Pull A')).querySelector<HTMLElement>('.swpane.cp')).toBeNull()
    expect(
      requiredTestValue(requiredTestValue(rowOf('Pull A')).querySelector<HTMLElement>('.swpane.del')).textContent,
    ).toBe('Remove')
    swipe(rowOf('Pull A'), 60, 330)
    expect(requiredTestValue(S().queue).ids).toEqual(['a', 'b', 'c'])

    swipe(rowOf('Pull A'), 330, 60)
    expect(requiredTestValue(S().queue).ids).toEqual(['a', 'c'])
    expect(requiredTestValue(S().rotation).sequence).toEqual(['a', 'c'])
    expect(S().dayPlan).toEqual({}) // its future pin was swept with it
    expect(S().routines).toHaveLength(3) // out of the loop, not deleted
    expect(useUI.getState().toastMsg).toBe('“Pull A” is out of the loop.')

    undo()
    expect(S().queue).toEqual(loop.queue)
    expect(S().rotation).toEqual(loop.rotation)
    expect(S().dayPlan).toEqual(loop.dayPlan)
  })

  it('Undo after the loop changed again slots the routine back at its old place', () => {
    mount('schedule', clone(loop))
    swipe(rowOf('Pull A'), 330, 60)
    const pending = useUI.getState().toastAction
    interact(() =>
      useStore.getState().update((s) => {
        s.queue = { ...requiredTestValue(s.queue), ids: ['c', 'a'] }
        s.rotation = { ...requiredTestValue(s.rotation), sequence: ['c', 'a'] }
      }),
    )
    interact(() => requiredTestValue(pending).run())
    expect(requiredTestValue(S().queue).ids).toEqual(['c', 'b', 'a'])
    expect(requiredTestValue(S().rotation).sequence).toEqual(['c', 'b', 'a'])
  })

  // The store's update, the way Plan's editor saves (Plan.tsx setSeq).
  const setSeq = (ids: string[]) =>
    useStore.getState().update((s) => {
      if (ids.length) saveRotation(s, ids, 'My loop')
      else {
        s.queue = null
        s.rotation = { ...requiredTestValue(s.rotation), sequence: [] }
        s.scheduleMode = 'rotation'
      }
    })

  it('Undo after switching to Fixed week puts the routine back in the saved loop and stays on Fixed week', () => {
    mount('schedule', clone(loop))
    interact(() => {
      takeOutOfLoop('b', setSeq, ['a', 'b', 'c'], 'My loop')
    })
    const pending = useUI.getState().toastAction
    interact(() =>
      useStore.getState().update((s) => {
        chooseFixedWeek(s)
      }),
    )
    interact(() => requiredTestValue(pending).run())
    expect(S().queue).toBeNull()
    expect(scheduleModeOf(S())).toBe('week')
    expect(requiredTestValue(S().rotation).sequence).toEqual(['a', 'b', 'c'])
  })

  it('the same after taking out the last routine, where the loop itself did not change', () => {
    mount('schedule', {
      ...clone(loop),
      rotation: { ...loop.rotation, sequence: ['a'] },
      queue: { ...loop.queue, ids: ['a'] },
    })
    interact(() => {
      takeOutOfLoop('a', setSeq, ['a'], 'My loop')
    })
    expect(S().queue).toBeNull()
    const pending = useUI.getState().toastAction
    interact(() =>
      useStore.getState().update((s) => {
        chooseFixedWeek(s)
      }),
    )
    interact(() => requiredTestValue(pending).run())
    expect(S().queue).toBeNull()
    expect(scheduleModeOf(S())).toBe('week')
    expect(requiredTestValue(S().rotation).sequence).toEqual(['a'])
  })

  it('a coach’s queue written meanwhile is left alone by the Undo', () => {
    mount('schedule', clone(loop))
    interact(() => {
      takeOutOfLoop('b', setSeq, ['a', 'b', 'c'], 'My loop')
    })
    const pending = useUI.getState().toastAction
    const coach = { ids: ['c', 'a'], since: 5, startsOn: '2026-10-02', label: 'Coach' }
    interact(() =>
      useStore.getState().update((s) => {
        s.queue = clone(coach)
      }),
    )
    interact(() => requiredTestValue(pending).run())
    expect(S().queue).toEqual(coach)
    expect(requiredTestValue(S().rotation).sequence).toEqual(['a', 'b', 'c'])
  })

  it('Undo for a routine deleted meanwhile says it is too late', () => {
    mount('schedule', clone(loop))
    interact(() => {
      takeOutOfLoop('b', setSeq, ['a', 'b', 'c'], 'My loop')
    })
    const pending = useUI.getState().toastAction
    interact(() =>
      useStore.getState().update((s) => {
        deleteRoutine(s, 'b')
      }),
    )
    interact(() => requiredTestValue(pending).run())
    expect(requiredTestValue(S().queue).ids).toEqual(['a', 'c'])
    expect(useUI.getState().toastMsg).toBe('Too late, that one’s gone')
  })

  it('the edit-mode minus has the same Undo, and weekday rows never swipe', () => {
    mount('schedule', { ...clone(loop), week: { 1: ['c'], 2: ['a'] } })
    click(
      requiredTestValue(
        [...requiredTestValue(host).querySelectorAll<HTMLElement>('.plan-textbtn')].find(
          (b) => b.textContent === 'Edit',
        ),
      ),
    )
    click(
      requiredTestValue(
        requiredTestValue(host).querySelector<HTMLButtonElement>('button.plan-minus[aria-label="Remove Legs"]'),
      ),
    )
    expect(requiredTestValue(S().queue).ids).toEqual(['a', 'b'])
    undo()
    expect(requiredTestValue(S().queue).ids).toEqual(['a', 'b', 'c'])
    void interact(() => requiredTestValue(root).unmount())
    requiredTestValue(host).remove()

    mount('schedule', { week: { 1: ['a'], 3: ['b'] } }) // a fixed week
    expect(requiredTestValue(host).querySelectorAll<HTMLElement>('.plan-day').length).toBeGreaterThan(0)
    expect(swrows()).toHaveLength(0)
  })

  it('a coach’s own queue does not swipe', () => {
    mount('schedule', { ...clone(loop), queue: { ...loop.queue, rotationId: 'someone-else' } })
    expect(swrows()).toHaveLength(0)
  })
})

describe('restoreRoutine', () => {
  const base = (): NonNullable<Parameters<typeof restoreRoutine>[0]> => ({
    routines: [routine('a', 'A'), routine('b', 'B'), routine('c', 'C')],
    week: { 1: ['a', 'b'], 3: 'b' },
    dayPlan: { '2099-01-01': 'b', '2099-01-02': 'a' },
    rotation: { id: 'r', sequence: ['b', 'c'], label: '' },
    queue: { ids: ['c', 'b'], since: 0, startsOn: '', label: '' },
  })

  it('puts back what deleteRoutine took, at the same places', () => {
    const s = base()
    const snap = routineSnapshot(s, 'b')
    deleteRoutine(s, 'b')
    requiredTestValue(s.rotation).sequence = ['c']
    requiredTestValue(s.queue).ids = ['c'] // a save in between dropped it too
    expect(restoreRoutine(s, snap)).toBe(true)
    expect(requiredTestValue(s.routines).map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(s.week).toEqual({ 1: ['a', 'b'], 3: ['b'] })
    expect(s.dayPlan).toEqual(base().dayPlan)
    expect(requiredTestValue(s.rotation).sequence).toEqual(['b', 'c'])
    expect(requiredTestValue(s.queue).ids).toEqual(['c', 'b'])
  })

  it('fits into lists that got shorter, keeps a date planned since, and never doubles a routine', () => {
    const s = base()
    const snap = routineSnapshot(s, 'b')
    deleteRoutine(s, 'b')
    s.routines = [requiredTestValue(s.routines)[1]] // A deleted meanwhile
    delete requiredTestValue(s.week)[1]
    requiredTestValue(s.dayPlan)['2099-01-01'] = 'c'
    expect(restoreRoutine(s, snap)).toBe(true)
    expect(s.routines.map((r) => r.id)).toEqual(['c', 'b'])
    expect(requiredTestValue(s.week)[1]).toEqual(['b'])
    expect(requiredTestValue(s.dayPlan)['2099-01-01']).toBe('c')
    expect(restoreRoutine(s, snap)).toBe(false)
    expect(s.routines.map((r) => r.id)).toEqual(['c', 'b'])
  })
})
