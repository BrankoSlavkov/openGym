import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXDB } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.tsx'
import type { EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSolidSheets())

// A weighted machine exercise: double progression adds the two rep steppers and the
// Epley deload stepper, four in one row (QA C6).
const ex = EXDB.find((e) => e.id === '0009')
const mounted: TestRoot[] = []

function renderConfig(cfg: EntryTarget|null|undefined) {
  exConfigSheet(requiredTestValue(ex), { sets: 3, reps: 10, weight: 40, mode: 'reps', ...cfg }, vi.fn())
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  const row = [...host.querySelectorAll<HTMLElement>('.cfgrow')].find((r) =>
    r.querySelector<HTMLElement>('.stp-l')?.textContent.startsWith('Step'),
  )
  return { host, row }
}

describe('exercise configuration progression row', () => {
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

  it('marks the four-stepper double-progression row so it can wrap into pairs on phones', () => {
    const { row } = renderConfig({ prog: 'double' })
    expect(requiredTestValue(row).querySelectorAll<HTMLElement>('.stp-w')).toHaveLength(4)
    expect(requiredTestValue(row).classList.contains('cfgrow-4')).toBe(true)
  })

  it('leaves the shorter rows alone', () => {
    // linear on a weighted exercise: Step + Deload, two steppers
    const linear = renderConfig({ prog: 'linear' })
    expect(requiredTestValue(linear.row).querySelectorAll<HTMLElement>('.stp-w')).toHaveLength(2)
    expect(requiredTestValue(linear.row).classList.contains('cfgrow-4')).toBe(false)
    // double on a body-weight exercise with nothing added: no Epley deload, and no weight Step
    // either (#583), so just the rep range
    const bw = renderConfig({ prog: 'double', weight: 0, bodyweight: true })
    expect(bw.row).toBeUndefined()
    const range = [...bw.host.querySelectorAll<HTMLElement>('.cfgrow')].find(
      (r) => r.querySelector<HTMLElement>('.stp-l')?.textContent === 'Reps from',
    )
    expect(requiredTestValue(range).querySelectorAll<HTMLElement>('.stp-w')).toHaveLength(2)
    expect(requiredTestValue(range).classList.contains('cfgrow-4')).toBe(false)
  })
})
