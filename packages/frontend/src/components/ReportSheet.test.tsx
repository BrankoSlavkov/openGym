/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// "Performance report (PDF)": the range picker says what it will cover and hands that range to
// the printout, the four-week default included.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'
import { reportRange } from '../lib/report.ts'
import { loadSolidSheets, reportSheet } from './sheets/solid-sheets-lazy.ts'
import { mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'

const printReport = vi.hoisted(() => vi.fn())
vi.mock('../lib/report-print.ts', () => ({ printReport }))

const iso = (n: number) => {
  const d = new Date()
  d.setHours(12)
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}
const mounted: TestRoot[] = []
let host: HTMLDivElement

beforeAll(async () => {
  await loadSolidSheets()
})
beforeEach(() => {
  printReport.mockReset()
  useStore.setState({
    user: { id: 'u1', name: 'Ana' } as never,
    S: {
      ...structuredClone(DEF),
      unit: 'kg',
      workouts: [
        { id: 'a', d: iso(2), entries: [] },
        { id: 'b', d: iso(20), entries: [] },
        { id: 'c', d: iso(60), entries: [] },
      ],
      bodyweight: [],
    },
  })
  interact(() => reportSheet())
  host = mountTopSheet(mounted)
})
afterEach(() => {
  unmountAll(mounted)
  useUI.setState({ sheets: [] })
  useStore.setState({ user: null })
})

const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const summary = () => $(host, '[data-report-summary]').textContent

describe('ReportSheet', () => {
  it('starts on four weeks and counts the workouts in it', () => {
    expect(requiredTestValue(button('4 weeks')).getAttribute('aria-pressed')).toBe('true')
    expect(summary()).toContain('2 workouts')
  })

  it('switches range and prints exactly that range for the signed-in person', () => {
    interact(() => requiredTestValue(button('7 days')).click())
    expect(summary()).toContain('1 workout')
    interact(() => requiredTestValue(button('Create PDF')).click())
    expect(useUI.getState().sheets).toHaveLength(0) // closed
    const [S, opts] = printReport.mock.calls[0]
    expect(S).toBe(useStore.getState().S)
    expect(opts).toMatchObject({
      range: '7d',
      owner: 'Ana',
      from: reportRange('7d', { today: todayISO() }).from,
      to: todayISO(),
    })
  })

  it('custom shows two dates', () => {
    interact(() => requiredTestValue(button('Custom')).click())
    expect(host.querySelectorAll<HTMLElement>('[data-datefield]')).toHaveLength(2)
    interact(() => requiredTestValue(button('3 months')).click())
    expect(summary()).toContain('3 workouts')
  })
})
