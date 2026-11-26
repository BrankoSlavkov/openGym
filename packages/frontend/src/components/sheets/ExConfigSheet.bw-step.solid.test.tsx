import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSolidSheets } from './solid-sheets-lazy.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.tsx'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSolidSheets())

/* #583: a bodyweight exercise with nothing added has no weight to step up, so the progression
   asks for no Step there; it climbs in reps, then sets. A weighted one keeps its Step. */
const mounted: [TestRoot, HTMLDivElement][] = []
function render(sheet: SheetEntry|undefined) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push([root, host])
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  return host
}
const save = (host: HTMLDivElement) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')
const hasStep = (host: HTMLDivElement) => host.textContent.includes('Step (kg)')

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

describe('the progression step on bodyweight work (#583)', () => {
  it('push-ups with nothing added: no step, a word on how it climbs, and Save works even with a step of 0 stored', () => {
    const onSave = vi.fn()
    exConfigSheet(EXIDX['0662'], { sets: 3, reps: 10, weight: 0, mode: 'reps', prog: 'linear', inc: 0 }, onSave)
    const host = render(useUI.getState().sheets.at(-1))
    expect(hasStep(host)).toBe(false)
    expect(host.textContent).toContain('it goes up in reps, then sets')
    expect(requiredTestValue(save(host)).disabled).toBe(false)
    void interact(() => requiredTestValue(save(host)).click())
    // what was stored stays as it was
    expect(onSave.mock.calls[0][0]).toMatchObject({ prog: 'linear' })
  })
  it('push-ups with a vest on (weight added) and a barbell lift keep the step', () => {
    exConfigSheet(EXIDX['0662'], { sets: 3, reps: 10, weight: 10, mode: 'reps', prog: 'linear' }, vi.fn())
    expect(hasStep(render(useUI.getState().sheets.at(-1)))).toBe(true)
    exConfigSheet(EXIDX['0025'], { sets: 3, reps: 8, weight: 60, mode: 'reps', prog: 'linear' }, vi.fn())
    expect(hasStep(render(useUI.getState().sheets.at(-1)))).toBe(true)
  })
})
