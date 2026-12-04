import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.ts'
import type { EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

// #445: with Pyramid sets on, the exercise settings had no weight field at all. Each set now has
// its own, next to its reps and rest.
const ex = EXDB.find((e) => e.id === '0009') // a weighted machine exercise
const mounted: TestRoot[] = []

function renderConfig(cfg: EntryTarget = {}, exercise = ex) {
  const onSave = vi.fn()
  exConfigSheet(
    requiredTestValue(exercise),
    { sets: 3, reps: 10, weight: 0, mode: 'reps', pyramid: [12, 10, 8], ...cfg },
    onSave,
  )
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return { host, onSave }
}
const weightFields = (host: HTMLDivElement) =>
  [...host.querySelectorAll<HTMLElement>('.stp-w')]
    .filter((w) => w.querySelector<HTMLElement>('.stp-l')?.textContent === 'Weight (kg)')
    .map((w) => w.querySelector<HTMLInputElement>('input.num'))
function type(el: HTMLInputElement | null, value: string) {
  requiredTestValue(
    requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set,
  ).call(el, value)
  requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
}
const leave = (el: HTMLInputElement | null) =>
  requiredTestValue(el).dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
const save = (host: HTMLDivElement) =>
  requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click()

describe('exercise settings: weight per pyramid set (#445)', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })

  it('shows one weight field per set and saves what was typed', () => {
    const { host, onSave } = renderConfig()
    const fields = weightFields(host)
    expect(fields).toHaveLength(3)
    interact(() => {
      type(fields[0], '40')
      leave(fields[0])
    })
    interact(() => {
      type(fields[2], '60')
      leave(fields[2])
    })
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0].pyramid).toEqual([12, 10, 8])
    expect(onSave.mock.calls[0][0].pyramidWeight).toEqual([40, 0, 60])
  })

  it('opens on the saved weights and writes no field when every set is left at 0', () => {
    const { host, onSave } = renderConfig({ pyramidWeight: [40, 50, 60] })
    expect(weightFields(host).map((f) => requiredTestValue(f).value)).toEqual(['40', '50', '60'])
    const blank = renderConfig()
    void interact(() => save(blank.host))
    expect(blank.onSave.mock.calls[0][0]).not.toHaveProperty('pyramidWeight')
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0].pyramidWeight).toEqual([40, 50, 60])
  })

  it('keeps bodyweight work on its one Added load', () => {
    const { host, onSave } = renderConfig({ bodyweight: true, pyramidWeight: [40, 50, 60] })
    expect(weightFields(host)).toHaveLength(0)
    void interact(() => save(host))
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('pyramidWeight')
  })
})
