import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.tsx'
import { bindUI } from '../../components/ui.tsx'
import type { EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSolidSheets())

// Triple progression (issue #179) on the exercise's settings: picked like any rule, with the set
// ceiling next to the rep range.
const ex = EXDB.find((e) => e.id === '0009')
const mounted: [TestRoot, HTMLDivElement][] = []

function render(sheet: SheetEntry|undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const open = (cfg: EntryTarget|null|undefined, onSave: import("vite-plus/test").Mock<((...args: unknown[]) => unknown)> = vi.fn()) => {
  exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 12, weight: 40, mode: 'reps', ...cfg }, onSave)
  return render(useUI.getState().sheets.at(-1))
}
const rowNamed = (host: HTMLDivElement, title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const labels = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLElement>('.stp-l')].map((l) => l.textContent)
const stepperValue = (host: HTMLDivElement, label: string) =>
  [...host.querySelectorAll<HTMLElement>('.stp-w')]
    .find((w) => w.querySelector<HTMLElement>('.stp-l')?.textContent === label)
    ?.querySelector('input')?.value
const save = (host: HTMLDivElement) =>
  interact(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click())
const pickRule = (host: HTMLDivElement, name: string|undefined) => {
  void interact(() => requiredTestValue(rowNamed(host, 'Rule')).click())
  const picker = render(useUI.getState().sheets.at(-1))
  const options = [...picker.querySelectorAll<HTMLButtonElement>('button.lrow')].map((el) => el.querySelector<HTMLElement>('.lrow-t')?.textContent)
  const el = [...picker.querySelectorAll<HTMLButtonElement>('button.lrow')].find((b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === name)
  if (el) void interact(() => el.click())
  return options
}

describe('exercise settings: triple progression', () => {
  beforeEach(() => {
    bindUI(useUI)
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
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

  it('picked as the rule, it shows its explanation, the rep range and where the sets stop', () => {
    const onSave = vi.fn()
    const host = open({}, onSave)
    expect(pickRule(host, 'Triple progression')).toContain('Triple progression')
    expect(host.textContent).toContain('then a set is added')
    expect(labels(host)).toEqual(expect.arrayContaining(['Sets from', 'Reps from', 'Reps up to', 'Sets up to']))
    expect(labels(host)).not.toContain('Reps')
    // Room for two more sets to begin with, the usual 3 to 5.
    expect(stepperValue(host, 'Sets up to')).toBe('5')
    void save(host)
    expect(onSave.mock.calls[0][0]).toMatchObject({ prog: 'triple', sets: 3, setsMax: 5, reps: 12, repsMin: 10 })
  })

  it('reopens a saved triple plan with its numbers, and a ceiling at the sets is not written', () => {
    const onSave = vi.fn()
    const host = open({ prog: 'triple', sets: 4, setsMax: 4, reps: 12, repsMin: 8 }, onSave)
    expect(stepperValue(host, 'Sets up to')).toBe('4')
    expect(stepperValue(host, 'Reps from')).toBe('8')
    void save(host)
    expect(onSave.mock.calls[0][0]).toMatchObject({ prog: 'triple', sets: 4, repsMin: 8 })
    expect('setsMax' in onSave.mock.calls[0][0]).toBe(false)
  })

  it('is not offered on bodyweight work with nothing added, which climbs reps and sets already', () => {
    const host = open({ bodyweight: true, weight: 0 })
    expect(pickRule(host, 'nothing')).not.toContain('Triple progression')
  })

  it('a plan with another rule saves no set ceiling', () => {
    const onSave = vi.fn()
    const host = open({ prog: 'double', repsMin: 8, setsMax: 5 }, onSave)
    expect(labels(host)).not.toContain('Sets up to')
    void save(host)
    expect('setsMax' in onSave.mock.calls[0][0]).toBe(false)
  })
})
