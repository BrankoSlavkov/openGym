import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.ts'
import { exLine } from '../../lib/history.ts'
import type { EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

// Back-off sets (lib/backoff.ts): a switch under the progression Step, saved as `backoff: true`.
const ex = EXDB.find((e) => e.id === '0025') // barbell bench press
const assisted = EXDB.find((e) => e.id === '0009') // assisted chest dip: less load is harder
const mounted: [TestRoot, HTMLDivElement][] = []

function render(sheet: SheetEntry | undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const backoffRow = (host: HTMLDivElement) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Back-off sets',
  )
const toggle = (host: HTMLDivElement) =>
  requiredTestValue(
    requiredTestValue(backoffRow(host)).querySelector<HTMLInputElement>('button, [role=switch], input[type=checkbox]'),
  ).click()
const save = (host: HTMLDivElement) =>
  requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click()
const open = (cfg: EntryTarget | null | undefined, onSave: Parameters<typeof exConfigSheet>[2] = () => {}) => {
  exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 6, weight: 26, mode: 'reps', inc: 2, ...cfg }, onSave)
  return render(useUI.getState().sheets.at(-1))
}

describe('exercise settings: back-off sets', () => {
  beforeEach(() => {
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

  it('is off by default and saves no field, so the plan keeps its shape', () => {
    const onSave = vi.fn()
    const host = open({}, onSave)
    expect(backoffRow(host)).toBeTruthy()
    expect(host.textContent).toContain('All sets at the same weight.')
    void interact(() => save(host))
    expect('backoff' in onSave.mock.calls[0][0]).toBe(false)
  })

  it('switched on, previews the sets and saves the flag', () => {
    const onSave = vi.fn()
    const host = open({}, onSave)
    void interact(() => toggle(host))
    expect(host.textContent).toContain('Sets open at 26 → 24 → 22 kg.')
    void interact(() => save(host))
    const saved = onSave.mock.calls[0][0]
    expect(saved.backoff).toBe(true)
    expect(saved.inc).toBe(2)
    expect(exLine({ id: requiredTestValue(ex).id, ...saved }, 'kg')).toBe('3 × 6 · 26 → 24 → 22 kg')
  })

  it('switched off again, drops the flag', () => {
    const onSave = vi.fn()
    const host = open({ backoff: true }, onSave)
    void interact(() => toggle(host))
    void interact(() => save(host))
    expect('backoff' in onSave.mock.calls[0][0]).toBe(false)
  })

  it('is not offered on an assistance machine', () => {
    exConfigSheet(requiredTestValue(assisted), { sets: 3, reps: 6, weight: 30, mode: 'reps' }, vi.fn())
    expect(backoffRow(render(useUI.getState().sheets.at(-1)))).toBeUndefined()
  })

  it('is not offered for pyramid sets', () => {
    const host = open({ pyramid: [12, 10, 8] }, vi.fn())
    expect(backoffRow(host)).toBeUndefined()
  })
})
