import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXDB, EXIDX } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet, exercisePicker, swapActiveWorkoutToBackup } from '../../sheets.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

/* Planned substitutes (Discord "Substitutions for a routine"): picked in the routine editor's
   exercise sheet, offered first by the swap picker, kept by every sheet that saves the slot. */
const ex = EXDB.find((e) => e.id === '0025')
const mounted: [TestRoot, HTMLDivElement][] = []
function render(sheet: SheetEntry | undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const row = (host: HTMLDivElement, title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )
const save = (host: HTMLDivElement) =>
  requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click()

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState((s) => ({ S: { ...s.S, unit: 'kg', restSec: 120 } }))
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(([root, host]) => {
      root.unmount()
      host.remove()
    })
  })
})

describe("the routine editor's exercise sheet", () => {
  it('shows the backups and keeps them on save; without any, no field', () => {
    const onSave = vi.fn()
    exConfigSheet(
      requiredTestValue(ex),
      { sets: 3, reps: 8, weight: 60, mode: 'reps', subs: ['0047', '0289'] },
      onSave,
      null,
      null,
      null,
      null,
      undefined,
      { backups: true },
    )
    const host = render(useUI.getState().sheets.at(-1))
    expect(
      requiredTestValue(requiredTestValue(row(host, 'Backups')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('2')
    expect(requiredTestValue(row(host, 'Backups')).textContent).toContain(exerciseNameFor(EXIDX['0047']))
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0].subs).toEqual(['0047', '0289'])

    const none = vi.fn()
    exConfigSheet(
      requiredTestValue(ex),
      { sets: 3, reps: 8, weight: 60, mode: 'reps' },
      none,
      null,
      null,
      null,
      null,
      undefined,
      {
        backups: true,
      },
    )
    const second = render(useUI.getState().sheets.at(-1))
    void interact(() => save(second))
    expect('subs' in none.mock.calls[0][0]).toBe(false)
  })

  it('adds one from the library and removes one', () => {
    const onSave = vi.fn()
    exConfigSheet(
      requiredTestValue(ex),
      { sets: 3, reps: 8, weight: 60, mode: 'reps', subs: ['0047'] },
      onSave,
      null,
      null,
      null,
      null,
      undefined,
      { backups: true },
    )
    const host = render(useUI.getState().sheets.at(-1))
    void interact(() => requiredTestValue(row(host, 'Backups')).click())
    const sheet = render(useUI.getState().sheets.at(-1))
    // The name in a sentence is title-cased like everywhere else it is shown (QA v1.4.2).
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe(
      'Backups for ' + exerciseNameText(ex),
    )
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('h3')).textContent).toBe(
      'Backups for Barbell Bench Press',
    )
    interact(() =>
      requiredTestValue([...sheet.querySelectorAll('button')].find((b) => b.textContent === 'Add a backup')).click(),
    )
    const picker = render(useUI.getState().sheets.at(-1))
    const name = exerciseNameFor(EXIDX['0289'])
    void interact(() =>
      requiredTestValue(
        [...picker.querySelectorAll<HTMLElement>('.chip')].find((c) => c.textContent === 'All'),
      ).click(),
    )
    const input = picker.querySelector<HTMLInputElement>('input.input')
    interact(() => {
      requiredTestValue(
        requiredTestValue(Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')).set,
      ).call(input, name)
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    const pick = [...picker.querySelectorAll<HTMLElement>('.item')].find(
      (el) => el.querySelector<HTMLElement>('.tt')?.textContent === name,
    )
    void interact(() => requiredTestValue(requiredTestValue(pick).querySelector<HTMLElement>('.tap-main')).click())
    interact(() =>
      requiredTestValue(
        [...sheet.querySelectorAll('button')].find(
          (b) => b.getAttribute('aria-label') === 'Remove “' + exerciseNameText(EXIDX['0047']) + '”',
        ),
      ).click(),
    )
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0].subs).toEqual(['0289'])
  })

  it('suggests a few backups to add in one tap, no Coach needed (#1003)', () => {
    const onSave = vi.fn()
    exConfigSheet(
      requiredTestValue(ex),
      { sets: 3, reps: 8, weight: 60, mode: 'reps' },
      onSave,
      null,
      null,
      null,
      null,
      undefined,
      {
        backups: true,
      },
    )
    const host = render(useUI.getState().sheets.at(-1))
    void interact(() => requiredTestValue(row(host, 'Backups')).click())
    const sheet = render(useUI.getState().sheets.at(-1))
    const adds = [...sheet.querySelectorAll('button')].filter((b) =>
      /^Add “.*” as a backup$/.test(b.getAttribute('aria-label') || ''),
    )
    expect(adds.length).toBe(3)
    const first = requiredTestValue(adds[0].getAttribute('aria-label')).slice(5, -13)
    interact(() => adds[0].click())
    // Added to the list, and no longer suggested.
    expect([...sheet.querySelectorAll<HTMLElement>('.backup-open .lrow-t')].map((n) => n.textContent)).toEqual([first])
    expect(
      [...sheet.querySelectorAll('button')].some(
        (b) => b.getAttribute('aria-label') === 'Add “' + first + '” as a backup',
      ),
    ).toBe(false)
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0].subs).toHaveLength(1)
    expect(onSave.mock.calls[0][0].subs[0]).not.toBe('0025')
  })

  it('a tap on a backup sets its own plan, saved with the slot (#978)', () => {
    const onSave = vi.fn()
    exConfigSheet(
      requiredTestValue(ex),
      { sets: 3, reps: 8, weight: 60, mode: 'reps', subs: ['0047'] },
      onSave,
      null,
      null,
      null,
      null,
      undefined,
      { backups: true },
    )
    const host = render(useUI.getState().sheets.at(-1))
    void interact(() => requiredTestValue(row(host, 'Backups')).click())
    const sheet = render(useUI.getState().sheets.at(-1))
    const open = sheet.querySelector<HTMLElement>('.backup-open')
    expect(requiredTestValue(open).textContent).toContain('Same plan as this exercise')
    void interact(() => requiredTestValue(open).click())
    // The backup's own settings, opened on the slot's plan carried over: a real form, not a read view.
    const cfg = render(useUI.getState().sheets.at(-1))
    expect(cfg.textContent.toLowerCase()).toContain(exerciseNameText(EXIDX['0047']).toLowerCase())
    const plus = [...cfg.querySelectorAll('button')].find((b) =>
      /increase|more|\+/i.test(b.getAttribute('aria-label') || b.textContent),
    )
    expect(plus).toBeTruthy()
    void interact(() => save(cfg))
    expect(requiredTestValue(sheet.querySelector<HTMLElement>('.backup-open')).textContent).not.toContain(
      'Same plan as this exercise',
    )
    void interact(() => save(host))
    const saved = onSave.mock.calls[0][0]
    expect(saved.subs).toEqual(['0047'])
    expect(saved.subCfg['0047']).toMatchObject({ sets: 3, reps: 8 })
    expect(saved.subCfg['0047'].id).toBeUndefined()
  })

  it("elsewhere (a workout's own sheet) the row is not offered, and the backups still survive a save", () => {
    const onSave = vi.fn()
    exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 8, weight: 60, mode: 'reps', subs: ['0047'] }, onSave)
    const host = render(useUI.getState().sheets.at(-1))
    expect(row(host, 'Backups')).toBeUndefined()
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0].subs).toEqual(['0047'])
  })
})

describe('the swap picker', () => {
  it("lists the slot's backups first, and leaves them out while searching", () => {
    exercisePicker(() => {}, { title: 'Swap exercise', like: '0025', backups: ['0289', 'gone'] })
    const host = render(useUI.getState().sheets.at(-1))
    const heads = [...host.querySelectorAll<HTMLElement>('h4.sec')].map((h) => h.textContent)
    // then the suggested substitutes (#674), which leave out what is already a backup
    expect(heads.slice(0, 2)).toEqual(['Your backups', 'Suggested substitutes'])
    const first = requiredTestValue(host.querySelector<HTMLElement>('h4.sec')).nextElementSibling
    expect(requiredTestValue(first).textContent).toContain(exerciseNameFor(EXIDX['0289']))
    const suggested = host.querySelector<HTMLElement>('section[aria-label="Suggested substitutes"]')
    expect(requiredTestValue(suggested).textContent).not.toContain(exerciseNameFor(EXIDX['0289']))
  })
  it('no backups, no section', () => {
    exercisePicker(() => {}, { title: 'Swap exercise', like: '0025' })
    const host = render(useUI.getState().sheets.at(-1))
    expect([...host.querySelectorAll<HTMLElement>('h4.sec')].map((h) => h.textContent)).not.toContain('Your backups')
  })
})

describe('one tap from the exercise menu (#649)', () => {
  const slot = { id: '0025', mode: 'reps', sets: 4, reps: 6, weight: 80, restSec: 150, subs: ['0047', '0289'] }
  const install = (done = false) =>
    useStore.setState((s) => ({
      S: {
        ...s.S,
        workouts: [],
        routines: [{ id: 'r', name: 'Push', ex: [slot] }],
        active: {
          id: 'a',
          d: '2026-10-24',
          start: Date.now(),
          routineId: 'r',
          name: 'Push',
          cur: 0,
          entries: [{ id: '0025', rid: 'r', target: { ...slot }, plan: null, sets: [{ w: 80, r: 6, done }] }],
        },
      },
    }))

  it("puts the backup in the slot with the slot's plan, and swapping back is one tap too", () => {
    install()
    swapActiveWorkoutToBackup(0, '0047')
    let entry = requiredTestValue(useStore.getState().S.active).entries[0]
    expect(entry.id).toBe('0047')
    expect(entry.rid).toBe('r')
    expect(entry.target).toMatchObject({ sets: 4, reps: 6, restSec: 150, subs: ['0025', '0289'] })
    expect(requiredTestValue(entry.sets).filter((x) => !(x as typeof x & { warm?: boolean }).warm)).toHaveLength(4)
    swapActiveWorkoutToBackup(0, '0025')
    entry = requiredTestValue(useStore.getState().S.active).entries[0]
    expect(entry.id).toBe('0025')
    expect(requiredTestValue(entry.target).subs).toEqual(['0047', '0289'])
    // The routine itself is untouched: the swap is today's.
    expect(useStore.getState().S.routines[0].ex[0]).toEqual(slot)
  })

  it('asks first when sets are logged, the same as any swap', () => {
    install(true)
    swapActiveWorkoutToBackup(0, '0047')
    expect(requiredTestValue(useStore.getState().S.active).entries[0].id).toBe('0025')
    expect(useUI.getState().sheets.length).toBe(1)
  })
})
