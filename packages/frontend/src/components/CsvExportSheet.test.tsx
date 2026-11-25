// @vitest-environment happy-dom
// "Export as spreadsheet (CSV)" (#647): the range picker says what the file will hold, and each
// button downloads its own file.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { AppState, Workout } from '../lib/domain-types.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => {
  const S: AppState = { unit: 'kg' }
  return { S, toast: vi.fn() }
})
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({ S: mocks.S })
  return { useStore: Object.assign(<T,>(selector: (state: ReturnType<typeof snap>) => T) => selector(snap()), { getState: snap }) }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: mocks.toast, openSheet: vi.fn() })
  return { useUI: Object.assign(<T,>(selector: (state: ReturnType<typeof snap>) => T) => selector(snap()), { getState: snap }) }
})

const { CsvExportSheet } = await import('./CsvExportSheet.tsx')
const { todayISO } = await import('../lib/format.ts')

let root: TestRoot
let host: HTMLElementTagNameMap['div']
let close: () => void
const iso = (n: number) => {
  const d = new Date()
  d.setHours(12)
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}
const wk = (id: string, n: number): Workout => ({
  id,
  d: iso(n),
  start: new Date(iso(n) + 'T18:00:00').getTime(),
  entries: [
    {
      id: '0025',
      sets: [
        { w: 60, r: 5, done: true },
        { w: 60, r: 5, done: true },
      ],
    },
  ],
})

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  mocks.toast.mockClear()
  mocks.S = { unit: 'kg', workouts: [wk('a', 2), wk('b', 200)], bodyweight: [{ d: iso(1), w: 80 }] }
  close = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => root.render(<CsvExportSheet close={close} />))
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const button = (text: string) => {
  const found = [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)
  if (!found) throw new Error(`Missing button: ${text}`)
  return found
}
const summary = () => host.querySelector<HTMLElement>('[data-csv-summary]')?.textContent
const count = (kind: string) => host.querySelector<HTMLElement>(`[data-csv-count="${kind}"]`)?.textContent
const flush = () =>
  interactAsync(async () => {
    await Promise.resolve()
  })

describe('CsvExportSheet', () => {
  it('starts on everything and counts workouts and sets', () => {
    expect(button('All').getAttribute('aria-pressed')).toBe('true')
    expect(summary()).toBe('All')
    expect(count('workouts')).toBe('2 workouts · 4 sets')
    void interact(() => button('4 weeks').click())
    expect(count('workouts')).toContain('1 workout')
  })

  it('counts weigh-ins and measurements under the body file, not sets', () => {
    mocks.S = {
      ...mocks.S,
      bodyweight: [
        { d: iso(1), w: 80 },
        { d: iso(300), w: 82 },
      ],
      measurements: [{ d: iso(3), t: Date.now(), waist: 80 }],
    }
    void interact(() => root.render(<CsvExportSheet close={close} />))
    expect(count('body')).toBe('2 weigh-ins · 1 measurement')
    expect(count('body')).not.toContain('set')
    void interact(() => button('4 weeks').click())
    expect(count('body')).toBe('1 weigh-in · 1 measurement')
  })

  it('leaves measurements out of the line when there are none', () => {
    expect(count('body')).toBe('1 weigh-in')
  })

  it('downloads body weight as its own file', async () => {
    let filename: string | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      filename = this.download
    })
    const objectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:csv')
    void interact(() => button('Body weight & measurements (CSV)').click())
    await flush()
    expect(filename).toBe('opengym-body-' + todayISO() + '.csv')
    const blob = objectURL.mock.calls[0]?.[0]
    expect(blob instanceof Blob && await blob.text()).toContain('weight_kg')
  })
})
