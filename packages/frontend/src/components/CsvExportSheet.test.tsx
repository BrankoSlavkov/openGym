/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// "Export as spreadsheet (CSV)" (#647): the range picker says what the file will hold, and each
// button downloads its own file.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { AppState, Workout } from '../lib/domain-types.ts'
import { interact, interactAsync, type TestRoot } from '../test-mount.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'
import { bodyCSV } from '../lib/export-csv.ts'
import { csvExportSheet, loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'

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
const mounted: TestRoot[] = []
let host: HTMLDivElement
const open = (S: AppState) => {
  unmountAll(mounted)
  useUI.setState({ sheets: [] })
  useStore.setState({ S: { ...structuredClone(DEF), ...S } })
  interact(() => csvExportSheet())
  host = mountTopSheet(mounted)
}

beforeAll(async () => {
  await loadSolidSheets()
})
beforeEach(() => {
  open({ unit: 'kg', workouts: [wk('a', 2), wk('b', 200)], bodyweight: [{ d: iso(1), w: 80 }] })
})
afterEach(() => {
  unmountAll(mounted)
  useUI.setState({ sheets: [] })
  vi.restoreAllMocks()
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
    interact(() => button('4 weeks').click())
    expect(count('workouts')).toContain('1 workout')
  })

  it('counts weigh-ins and measurements under the body file, not sets', () => {
    open({
      unit: 'kg',
      workouts: [wk('a', 2), wk('b', 200)],
      bodyweight: [
        { d: iso(1), w: 80 },
        { d: iso(300), w: 82 },
      ],
      measurements: [{ d: iso(3), t: Date.now(), waist: 80 }],
    })
    expect(count('body')).toBe('2 weigh-ins · 1 measurement')
    expect(count('body')).not.toContain('set')
    interact(() => button('4 weeks').click())
    expect(count('body')).toBe('1 weigh-in · 1 measurement')
  })

  it('leaves measurements out of the line when there are none', () => {
    expect(count('body')).toBe('1 weigh-in')
  })

  it('downloads body weight as its own file, exactly what lib/export-csv.ts writes', async () => {
    let filename: string | undefined
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      filename = this.download
    })
    const objectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:csv')
    const expected = bodyCSV(useStore.getState().S, { from: null, to: null })
    interact(() => button('Body weight & measurements (CSV)').click())
    await flush()
    expect(filename).toBe('opengym-body-' + todayISO() + '.csv')
    const blob = objectURL.mock.calls[0]?.[0]
    expect(blob instanceof Blob && (await blob.text())).toContain('weight_kg')
    expect(blob instanceof Blob && (await blob.text())).toBe(expected)
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
