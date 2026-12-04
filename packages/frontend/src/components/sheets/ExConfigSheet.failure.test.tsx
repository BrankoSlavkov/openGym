import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet, setsLine } from '../../sheets.ts'
import type { EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

// Sets to failure: "Last set to failure" on the exercise's settings, written only when on.
const ex = EXDB.find((e) => e.id === '0009')
const mounted: [TestRoot, HTMLDivElement][] = []

function render(sheet: SheetEntry | undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const open = (cfg: EntryTarget | null | undefined, onSave: Parameters<typeof exConfigSheet>[2] = () => {}) => {
  exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 5, weight: 40, mode: 'reps', ...cfg }, onSave)
  return render(useUI.getState().sheets.at(-1))
}
const rowNamed = (host: HTMLDivElement, title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )
const save = (host: HTMLDivElement) =>
  interact(() =>
    requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click(),
  )

describe('exercise settings: last set to failure', () => {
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

  it('is off by default and saves nothing then', () => {
    const onSave = vi.fn()
    const host = open({}, onSave)
    expect(
      requiredTestValue(
        requiredTestValue(rowNamed(host, 'Last set to failure')).querySelector<HTMLElement>('[role="switch"]'),
      ).getAttribute('aria-checked'),
    ).toBe('false')
    void save(host)
    expect('lastToFailure' in onSave.mock.calls[0][0]).toBe(false)
  })

  it('switched on, it saves the flag and says what it does', () => {
    const onSave = vi.fn()
    const host = open({}, onSave)
    void interact(() =>
      requiredTestValue(
        requiredTestValue(rowNamed(host, 'Last set to failure')).querySelector<HTMLElement>('[role="switch"]'),
      ).click(),
    )
    expect(host.textContent).toContain('counts as all-out effort unless you rate it')
    void save(host)
    expect(onSave.mock.calls[0][0].lastToFailure).toBe(true)
  })

  it('comes on with Greyskull, whose last set is an AMRAP, unless it was already decided', () => {
    const onSave = vi.fn()
    const host = open({}, onSave)
    void interact(() => requiredTestValue(rowNamed(host, 'Rule')).click())
    const picker = render(useUI.getState().sheets.at(-1))
    void interact(() =>
      requiredTestValue(
        [...picker.querySelectorAll<HTMLButtonElement>('button.lrow')].find(
          (el) => el.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Greyskull LP',
        ),
      ).click(),
    )
    expect(
      requiredTestValue(
        requiredTestValue(rowNamed(host, 'Last set to failure')).querySelector<HTMLElement>('[role="switch"]'),
      ).getAttribute('aria-checked'),
    ).toBe('true')
    void save(host)
    expect(onSave.mock.calls[0][0]).toMatchObject({ prog: 'greyskull', lastToFailure: true })
  })

  it('is not offered on a pyramid, which has its own Max set', () => {
    const host = open({ pyramid: [12, 8, 0] })
    expect(rowNamed(host, 'Last set to failure')).toBeUndefined()
  })

  it('the finish summary line marks a failure set', () => {
    expect(
      setsLine(
        [
          { w: 60, r: 5 },
          { w: 60, r: 9, f: true },
        ],
        'kg',
      ),
    ).toBe('60 kg × 5, 9 F')
    expect(
      setsLine(
        [
          { w: 60, r: 5 },
          { w: 65, r: 4, f: true },
        ],
        'kg',
      ),
    ).toBe('60×5 · 65×4 F')
  })
})
