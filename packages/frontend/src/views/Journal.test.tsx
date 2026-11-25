import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// gm-journal (1.4.5): Stats → More → Journal, one feed of every note, with filters and folders.
import React from 'react'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Journal from './Journal.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot, type Container } from '../test-mount.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})) }))
const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))

let root: TestRoot | null, container: HTMLElementTagNameMap['div'] | null
afterEach(() => {
  if (root) void interact(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})

function mount(patch = {}) {
  const S = clone(DEF)
  Object.assign(
    S,
    {
      workouts: [
        {
          id: 'a',
          d: '2026-10-01',
          start: 1,
          name: 'Push',
          note: 'Slept badly',
          entries: [{ id: '0025', sets: [{ w: 60, r: 8, done: true, note: 'shoulder pinch' }] }],
        },
        { id: 'b', d: '2026-11-01', start: 2, name: 'Legs', entries: [{ id: '0043', note: 'Knees happy', sets: [] }] },
      ],
      measurements: [{ d: '2026-10-15', t: 1, waist: 80, note: 'After the holidays' }],
      journalFolders: { f: { name: 'Shoulder', filter: { q: 'shoulder' }, _ts: 1 } },
    },
    patch,
  )
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  void interact(() =>
    requiredTestValue(root).render(
      <TestRouter>
        <Journal />
      </TestRouter>,
    ),
  )
}
const rows = () => [...requiredTestValue(container).querySelectorAll<HTMLElement>('.jn-row .jn-text')].map((e) => e.textContent)
const chip = (text: string) => [...requiredTestValue(container).querySelectorAll<HTMLElement>('.chip')].find((c) => c.textContent.includes(text))

describe('Journal', () => {
  it('lists every note newest first, grouped by month', () => {
    mount()
    expect(rows()).toEqual(['Knees happy', 'After the holidays', 'Slept badly', 'shoulder pinch'])
    expect(requiredTestValue(container).querySelectorAll<HTMLElement>('.jn-group')).toHaveLength(2)
  })
  it('a kind chip narrows the feed, a folder applies its saved filter', () => {
    mount()
    void interact(() => requiredTestValue(chip('Set notes')).click())
    expect(rows()).toEqual(['shoulder pinch'])
    void interact(() => requiredTestValue(chip('Set notes')).click())
    void interact(() => requiredTestValue(chip('Shoulder')).click())
    expect(rows()).toEqual(['shoulder pinch'])
    void interact(() => requiredTestValue(chip('All notes')).click())
    expect(rows()).toHaveLength(4)
  })
  it('says so when nothing is written yet', () => {
    mount({ workouts: [], measurements: [], journalFolders: {} })
    expect(requiredTestValue(container).textContent).toContain('Nothing written down yet')
  })
})
