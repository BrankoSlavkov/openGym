import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// "Performance report (PDF)": the range picker says what it will cover and hands that range to
// the printout, the four-week default included.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => ({ S: null as null | { unit: string; workouts: { id: string; d: string; entries: never[]; }[]; bodyweight: never[]; }, printReport: vi.fn() }))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ S: mocks.S, user: { name: 'Ana' } })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  return { useStore }
})
vi.mock('../lib/report-print.ts', () => ({ printReport: (...a: Parameters<NonNullable<typeof mocks.printReport>>) => mocks.printReport(...a) }))

const { ReportSheet } = await import('./ReportSheet.tsx')
const { todayISO } = await import('../lib/format.ts')
const { reportRange } = await import('../lib/report.ts')

let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div'], close: () => void
const iso = (n: number) => {
  const d = new Date()
  d.setHours(12)
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

beforeEach(() => {
  mocks.printReport.mockReset()
  mocks.S = {
    unit: 'kg',
    workouts: [
      { id: 'a', d: iso(2), entries: [] },
      { id: 'b', d: iso(20), entries: [] },
      { id: 'c', d: iso(60), entries: [] },
    ],
    bodyweight: [],
  }
  close = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(<ReportSheet close={close} />))
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const summary = () => $(host, '[data-report-summary]').textContent

describe('ReportSheet', () => {
  it('starts on four weeks and counts the workouts in it', () => {
    expect(requiredTestValue(button('4 weeks')).getAttribute('aria-pressed')).toBe('true')
    expect(summary()).toContain('2 workouts')
  })

  it('switches range and prints exactly that range for the signed-in person', () => {
    void act(() => requiredTestValue(button('7 days')).click())
    expect(summary()).toContain('1 workout')
    void act(() => requiredTestValue(button('Create PDF')).click())
    expect(close).toHaveBeenCalled()
    const [S, opts] = mocks.printReport.mock.calls[0]
    expect(S).toBe(mocks.S)
    expect(opts).toMatchObject({
      range: '7d',
      owner: 'Ana',
      from: reportRange('7d', { today: todayISO() }).from,
      to: todayISO(),
    })
  })

  it('custom shows two dates', () => {
    void act(() => requiredTestValue(button('Custom')).click())
    expect(host.querySelectorAll<HTMLElement>('[data-datefield]')).toHaveLength(2)
    void act(() => requiredTestValue(button('3 months')).click())
    expect(summary()).toContain('3 workouts')
  })
})
