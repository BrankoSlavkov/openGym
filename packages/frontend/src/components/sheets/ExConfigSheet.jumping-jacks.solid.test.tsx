import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { exConfigSheet } from '../../sheets.tsx'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSolidSheets())

const mounted: [TestRoot, HTMLDivElement][] = []
function open(existing?: EntryTarget) {
  const onSave = vi.fn()
  exConfigSheet(EXIDX['3094'], existing, onSave)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  const labels = [...host.querySelectorAll<HTMLElement>('.stp-l')].map((el) => el.textContent)
  const save = () =>
    interact(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click())
  return { host, labels, save, onSave }
}

describe('jumping-jack exercise settings', () => {
  beforeEach(() => {
    useUI.setState({ sheets: [] })
    useStore.setState((s) => ({ S: { ...s.S, unit: 'kg' } }))
  })
  afterEach(() =>
    interact(() =>
      mounted.splice(0).forEach(([root, host]) => {
        root.unmount()
        host.remove()
      }),
    ),
  )

  it('offers sets and reps for a newly added jumping jack', () => {
    const { labels } = open()
    expect(labels).toContain('Sets')
    expect(labels).toContain('Reps')
    expect(labels).not.toContain('Minutes')
    expect(labels).not.toContain('Intervals')
  })

  it('keeps the cardio form and values when editing a plan saved before the catalogue fix', () => {
    const { labels, save, onSave } = open({ sets: 2, min: 5, speed: 8 })
    expect(labels).toContain('Intervals')
    expect(labels).toContain('Minutes')
    expect(labels).not.toContain('Reps')
    save()
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ sets: 2, min: 5, speed: 8 }))
    expect(onSave.mock.calls[0][0]).not.toHaveProperty('reps')
  })
})
