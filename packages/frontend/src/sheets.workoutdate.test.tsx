import { sheetNode } from './components/sheets/top-sheet.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Editing when a saved workout happened (#218). The sets are the record and are never touched;
// what moves is where the session sits in history — which is also what the PR badges and the
// legacy sync key depend on, so both are checked from the sheet, not just from the helper.
import { beforeAll, describe, expect, it, beforeEach, afterEach, vi } from 'vite-plus/test'
import { loadSheets } from './components/sheets/sheets-lazy.ts'
import { useStore } from './store/useStore.ts'
import { useUI, type SheetHandle } from './store/useUI.ts'
import { workoutDateSheet, workoutDetailSheet, workoutDurationSheet } from './sheets.ts'
import { backfillStart } from './lib/backfill.ts'
import { startTimeOf } from './lib/workout-date.ts'
import { pickDate } from './components/DateField.test-util.ts'
import { workoutOption } from './lib/workout-options.test-util.ts'
import type { Workout } from './lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []
function render(open: () => unknown) {
  open()
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const type = (el: Element | null, value: string) => {
  requiredTestValue(
    requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set,
  ).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const unmountAll = () =>
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })

const entry = (id: string, w: number) => ({ id, sets: [{ w, r: 5, done: true }] })
const workout = (
  id: string,
  d: string,
  time: string | null | undefined,
  min: number,
  entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[],
  prs: string[] = [],
) => {
  const start = backfillStart(d, time)
  return { id, d, start, end: start + min * 60000, name: id, vol: 100, entries, prs }
}
const history = () => useStore.getState().S.workouts
const setHistory = (
  workouts:
    | {
        id: string
        d: string
        start: number
        end: number
        name: string
        vol: number
        entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[]
        prs: never[]
      }[]
    | (
        | Workout
        | { d: string; start: number; end: number; name: string; vol: number; entries: never[]; prs: never[] }
      )[],
) => useStore.setState((s) => ({ S: { ...s.S, workouts } }))

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
describe('changing the date of a saved workout', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null, toast: vi.fn() })
    document.body.innerHTML = ''
    setHistory([
      workout('early', '2026-08-20', '18:00', 60, [entry('bench', 80)], ['bench']),
      workout('late', '2026-08-25', '07:30', 47, [entry('bench', 90)], ['bench']),
    ])
  })
  afterEach(unmountAll)

  it('is offered from the workout detail sheet and opens prefilled', () => {
    const host = render(() => workoutDetailSheet(history()[1]))
    const open = workoutOption(host, 'Change date & time')
    expect(open).toBeTruthy()
    const edit = render(() => requiredTestValue(open).click())
    expect(requiredTestValue(edit.querySelector<HTMLElement>('h3')).textContent).toBe('Change date & time')
    expect(requiredTestValue(edit.querySelector<HTMLInputElement>('[data-datefield]')).value).toBe('2026-08-25')
    expect(requiredTestValue(edit.querySelector<HTMLInputElement>('input[type=time]')).value).toBe('07:30')
  })

  it('moves the session, keeps the length it had and re-files it in date order', () => {
    const host = render(() => workoutDateSheet(history()[1]))
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-18')
    interact(() => {
      type(host.querySelector<HTMLInputElement>('input[type=time]'), '06:15')
    })
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })

    expect(history().map((w) => w.id)).toEqual(['late', 'early'])
    const moved = history()[0]
    expect(moved.d).toBe('2026-08-18')
    expect(startTimeOf(moved)).toBe('06:15')
    expect(requiredTestValue(moved.end) - requiredTestValue(moved.start)).toBe(47 * 60000)
    expect(moved.entries).toEqual([entry('bench', 90)])
    expect(useUI.getState().toast).toHaveBeenCalledWith('Workout moved')
  })

  it('rebuilds the PR badges the new order implies', () => {
    // 90 kg was logged second, so 80 kg held the badge too. Moved first, the 80 kg session
    // is no longer a record and the 90 kg one is.
    const host = render(() => workoutDateSheet(history()[1]))
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-18')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history().map((w) => [w.id, w.prs])).toEqual([
      ['late', ['bench']],
      ['early', []],
    ])
  })

  it('does not offer a day in the future and leaves history alone', () => {
    const before = history()
    const host = render(() => workoutDateSheet(before[1]))
    // The picker greys out every day after today, so the future cannot even be picked (#809).
    expect(pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2099-01-01')).toBe(false)
    expect(requiredTestValue(host.querySelector<HTMLInputElement>('[data-datefield]')).value).toBe('2026-08-25')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history()).toEqual(before)
  })

  // At 01:42, today at 23:30 passed the date check and filed the session 22 hours ahead.
  it('refuses a time today that has not happened yet, counting the length it keeps', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 7, 26, 1, 42))
    try {
      const before = history()
      const host = render(() => workoutDateSheet(before[1])) // 47 minutes long
      pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-26')
      for (const time of ['23:30', '01:00']) {
        interact(() => {
          type(host.querySelector<HTMLInputElement>('input[type=time]'), time)
        })
        interact(() => {
          requiredTestValue(button(host, 'Save')).click()
        })
        expect(history(), time).toEqual(before)
        expect(useUI.getState().toast).toHaveBeenLastCalledWith('That’s still in the future. Try an earlier start.')
      }
      interact(() => {
        type(host.querySelector<HTMLInputElement>('input[type=time]'), '00:50')
      })
      interact(() => {
        requiredTestValue(button(host, 'Save')).click()
      })
      expect(requiredTestValue(history().find((w) => w.id === 'late')).d).toBe('2026-08-26')
    } finally {
      vi.useRealTimers()
    }
  })

  it('saving without changing anything closes and touches nothing', () => {
    const before = history()
    const host = render(() => workoutDateSheet(before[1]))
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history()).toEqual(before)
    expect(useUI.getState().toast).not.toHaveBeenCalled()
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('leaves a second workout on the same day in start-time order', () => {
    const host = render(() => workoutDateSheet(history()[1]))
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-20')
    interact(() => {
      type(host.querySelector<HTMLInputElement>('input[type=time]'), '21:00')
    })
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history().map((w) => w.id)).toEqual(['early', 'late'])
    expect(history()).toHaveLength(2)
  })

  // The note field only writes on blur, and moving a legacy record re-keys it — so a note
  // typed and left focused has to be flushed before the move, not after it.
  it('keeps a note typed but never blurred', () => {
    const host = render(() => workoutDetailSheet(history()[1]))
    interact(() => {
      type(host.querySelector('textarea'), 'felt strong')
    })
    const edit = render(() => requiredTestValue(workoutOption(host, 'Change date & time')).click())
    pickDate(edit.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-18')
    interact(() => {
      requiredTestValue(button(edit, 'Save')).click()
    })
    unmountAll()
    expect(requiredTestValue(history().find((w) => w.id === 'late')).note).toBe('felt strong')
  })

  it('a record written before ids keeps one identity for sync', () => {
    const legacy = {
      d: '2026-08-25',
      start: 1767636000000,
      end: 1767639600000,
      name: 'Old',
      vol: 0,
      entries: [],
      prs: [],
    }
    setHistory([legacy])
    const host = render(() => workoutDateSheet(legacy))
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-18')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history()).toHaveLength(1)
    expect(history()[0].id).toBe('2026-08-25|1767636000000')
    expect(history()[0].d).toBe('2026-08-18')
  })

  // The sheet keeps the copy it opened with. A sync that brings in the same record with its old
  // key frozen as its id (moved or edited on the other device) must not make its note and date
  // rows quietly write nowhere.
  it('keeps writing to a record from before ids after a sync froze its key as its id', () => {
    const legacy = {
      d: '2026-08-25',
      start: 1767636000000,
      end: 1767639600000,
      name: 'Old',
      vol: 0,
      entries: [],
      prs: [],
    }
    setHistory([legacy])
    const host = render(() => workoutDetailSheet(legacy))
    setHistory([{ ...legacy, id: '2026-08-25|1767636000000', d: '2026-08-24', _ts: 5 }])
    interact(() => {
      type(host.querySelector('textarea'), 'felt strong')
    })
    interact(() => {
      requiredTestValue(host.querySelector('textarea')).dispatchEvent(new FocusEvent('blur'))
    })
    expect(history()).toHaveLength(1)
    expect(history()[0].note).toBe('felt strong')
  })

  it('deletes only the workout it shows, also among records written before ids', () => {
    const a = { d: '2026-08-20', start: 1767200000000, end: 1767203600000, name: 'A', vol: 0, entries: [], prs: [] }
    const b = { d: '2026-08-25', start: 1767636000000, end: 1767639600000, name: 'B', vol: 0, entries: [], prs: [] }
    setHistory([a, b, history()[1]])
    const host = render(() => workoutDetailSheet(b))
    const confirm = render(() => requiredTestValue(workoutOption(host, 'Delete workout')).click())
    interact(() => {
      requiredTestValue(button(confirm, 'Delete')).click()
    })
    expect(history().map((w) => w.name)).toEqual(['A', 'late'])
  })

  it('does nothing when the workout was deleted from another sheet meanwhile', () => {
    const host = render(() => workoutDateSheet(history()[1]))
    setHistory([history()[0]])
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2026-08-18')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history().map((w) => w.id)).toEqual(['early'])
    expect(useUI.getState().toast).not.toHaveBeenCalledWith('Workout moved')
  })
})

// People forget to end a workout (Discord): a 47-minute session saved as five hours. The detail
// sheet corrects the length; the start, the day, the sets and the badges stay.
describe('changing the duration of a saved workout', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [], toastMsg: '', toastAction: null, toast: vi.fn() })
    document.body.innerHTML = ''
    setHistory([
      workout('early', '2026-08-20', '18:00', 60, [entry('bench', 80)], ['bench']),
      workout('forgot', '2026-08-25', '07:30', 300, [entry('bench', 90)], ['bench']),
    ])
  })
  afterEach(unmountAll)

  it('is offered from the workout detail sheet and opens at the length it has', () => {
    const host = render(() => workoutDetailSheet(history()[1]))
    const open = workoutOption(host, 'Change duration')
    expect(open).toBeTruthy()
    const edit = render(() => requiredTestValue(open).click())
    expect(requiredTestValue(edit.querySelector<HTMLElement>('h3')).textContent).toBe('Change duration')
    expect(requiredTestValue(edit.querySelector<HTMLInputElement>('input.num')).value).toBe('300')
  })

  it('shortens the session from its start and leaves everything else as it was', () => {
    const before = history()[1]
    const host = render(() => workoutDurationSheet(before))
    interact(() => {
      type(host.querySelector<HTMLInputElement>('input.num'), '50')
    })
    interact(() => {
      requiredTestValue(host.querySelector<HTMLButtonElement>('button[aria-label*=": Decrease"]')).click()
    })
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })

    const after = history()[1]
    expect(requiredTestValue(after.end) - requiredTestValue(after.start)).toBe(45 * 60000)
    expect(after.start).toBe(before.start)
    expect(after.d).toBe(before.d)
    expect(after.entries).toEqual(before.entries)
    expect(after.prs).toEqual(['bench'])
    expect(after._ts).toBeGreaterThan(0) // stamped: the sync keeps it over an older copy
    expect(history().map((w) => w.id)).toEqual(['early', 'forgot'])
    expect(useUI.getState().toast).toHaveBeenCalledWith('Duration changed')
  })

  // The minimum of a minute used to apply on every keystroke: emptying the field put a 1 back
  // at once, and the 75 typed after it read 175 — saved as 2h 55m without a word.
  it('lets the field be emptied to type a new length, and saves what was typed', () => {
    const host = render(() => workoutDurationSheet(history()[1]))
    const field = host.querySelector<HTMLInputElement>('input.num')
    interact(() => {
      type(field, '3')
    })
    interact(() => {
      type(field, '')
    })
    expect(requiredTestValue(field).value).toBe('')
    interact(() => {
      type(field, '75')
    })
    expect(requiredTestValue(field).value).toBe('75')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    const after = history()[1]
    expect(requiredTestValue(after.end) - requiredTestValue(after.start)).toBe(75 * 60000)
  })

  // QA 1.3.9: a cleared field was put back to 1 as it lost focus to Save, and the session saved as
  // one minute long without a word. It is refused now, with the reason, and the length is kept.
  it('refuses a field left empty or at 0, says why, and keeps the saved length', () => {
    const before = history()[1]
    const host = render(() => workoutDurationSheet(before))
    const field = host.querySelector<HTMLInputElement>('input.num')
    for (const typed of ['', '0']) {
      interact(() => {
        type(field, typed)
      })
      interact(() => {
        requiredTestValue(field).dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
      })
      expect(requiredTestValue(field).value === '' || requiredTestValue(field).value === '0', typed).toBe(true)
      expect(host.textContent).toContain('Enter how long it took (at least 1 minute).')
      interact(() => {
        requiredTestValue(button(host, 'Save')).click()
      })
      expect(history()[1]).toEqual(before)
      expect(useUI.getState().toast).toHaveBeenLastCalledWith('Enter how long it took (at least 1 minute).')
    }
    interact(() => {
      type(field, '40')
    })
    expect(host.textContent).not.toContain('at least 1 minute')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(requiredTestValue(history()[1].end) - requiredTestValue(history()[1].start)).toBe(40 * 60000)
  })

  // 99999 minutes saved as '1666h 39m', ending weeks from now.
  it('refuses more than a day, says why under the field, and keeps the saved length', () => {
    const before = history()[1]
    const host = render(() => workoutDurationSheet(before))
    const field = host.querySelector<HTMLInputElement>('input.num')
    interact(() => {
      type(field, '99999')
    })
    expect(host.textContent).toContain('That’s more than a day. Keep it to 24 hours or less.')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history()[1]).toEqual(before)
    expect(useUI.getState().toast).toHaveBeenLastCalledWith('That’s more than a day. Keep it to 24 hours or less.')
    interact(() => {
      type(field, '1440')
    })
    expect(host.textContent).not.toContain('more than a day')
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(requiredTestValue(history()[1].end) - requiredTestValue(history()[1].start)).toBe(1440 * 60000)
  })

  it('saving the same length closes and touches nothing', () => {
    const before = history()
    const host = render(() => workoutDurationSheet(before[1]))
    interact(() => {
      requiredTestValue(button(host, 'Save')).click()
    })
    expect(history()).toEqual(before)
    expect(useUI.getState().toast).not.toHaveBeenCalled()
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('keeps a note typed in the detail sheet but never blurred', () => {
    const host = render(() => workoutDetailSheet(history()[1]))
    interact(() => {
      type(host.querySelector('textarea'), 'forgot to stop')
    })
    const edit = render(() => requiredTestValue(workoutOption(host, 'Change duration')).click())
    interact(() => {
      type(edit.querySelector<HTMLInputElement>('input.num'), '60')
    })
    interact(() => {
      requiredTestValue(button(edit, 'Save')).click()
    })
    unmountAll()
    const saved = history().find((w) => w.id === 'forgot')
    expect(requiredTestValue(saved).note).toBe('forgot to stop')
    expect(requiredTestValue(requiredTestValue(saved).end) - requiredTestValue(requiredTestValue(saved).start)).toBe(
      60 * 60000,
    )
  })
})
