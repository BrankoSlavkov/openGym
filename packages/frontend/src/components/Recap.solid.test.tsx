/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Your week / Your month: the Home card on the first day of a week, its sheet, and the ×.
import type { JSX } from '@solidjs/web'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { RecapHomeCard } from './Recap.solid.tsx'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { mountTopSheet } from './sheets/top-sheet.test-util.ts'
import type { Workout } from '../lib/domain-types.ts'
import { $, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../lib/report-print.ts', () => ({ printReport: vi.fn() }))
const { printReport } = await import('../lib/report-print.ts')
const BENCH = '0025'
const mounted: TestRoot[] = []
beforeAll(() => loadSolidSheets())
const render = (el: () => JSX.Element) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
const wk = (d: string): Workout => ({
  id: 'w' + d,
  d,
  start: new Date(d + 'T10:00:00').getTime(),
  end: new Date(d + 'T11:00:00').getTime(),
  prs: [BENCH],
  entries: [{ id: BENCH, target: { mode: 'reps' }, sets: [{ w: 100, r: 5, done: true }] }],
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-26T09:00:00')) // a Monday
  useUI.setState({ sheets: [] })
  useStore.setState({
    S: { ...structuredClone(DEF), weekStart: 1, workouts: [wk('2026-10-20'), wk('2026-10-22')] },
    user: null,
  })
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
  vi.useRealTimers()
})

describe('Your week on Home', () => {
  it('shows last week on a Monday, opens the sheet with Share and PDF, and the × puts it away', () => {
    const host = render(() => <RecapHomeCard S={useStore.getState().S} />)
    expect($(host, '.card-head-title').textContent).toBe('Your week')
    expect($(host, '.card-head-sub').textContent).toBe('2 workouts · 1,000 kg · 2 new bests')
    interact(() => $(host, '.recap-card .tap-main').click())
    const sh = mountTopSheet(mounted)
    expect(sh.textContent).toContain('Share as image')
    expect([...sh.querySelectorAll<HTMLElement>('.recap-v')].map((e) => e.textContent)).toEqual([
      '2',
      '1,000 kg',
      '2',
      '1',
    ])
    interact(() => must([...sh.querySelectorAll('button')].find((b) => b.textContent.includes('Save as PDF'))).click())
    expect(printReport).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ range: 'custom', from: '2026-10-19', to: '2026-10-25' }),
    )
    interact(() => $(host, '[aria-label="Put it away"]').click())
    expect(useStore.getState().S.recapSeen).toBe('w:2026-10-19')
  })
  it('switched off, no card', () => {
    useStore.setState((s) => ({ S: { ...s.S, recap: false } }))
    expect(render(() => <RecapHomeCard S={useStore.getState().S} />).textContent).toBe('')
  })
})
