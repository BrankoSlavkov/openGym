import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// #261: "I want to write a note why I missed today, and see it in the heatmap." The day sheet
// offers a note on today and past days with nothing logged, the note sheet saves a quick pick
// and a line of text (or takes it away), and the calendar, heatmap, week strip and History show it.
// The day sheet and the calendar (Solid, B2): components/sheets/DayOverrideSheet.note.test.tsx.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { loadSheets } from './sheets.ts'
import Heatmap from './components/Heatmap.tsx'
import History from './views/History.tsx'
import { historyRows } from './views/history-rows.ts'
import { createComponent } from 'solid-js'
import { withDayNote } from './lib/day-notes.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

// The Solid sheets load on first use; loaded ahead, they open in the same tick.
beforeAll(() => loadSheets())

const clone = (
  v: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(v))
const S = () => useStore.getState().S
const mounted: TestRoot[] = []

function mount(el: import('./test-mount.ts').Renderable) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}

function install(extra = {}) {
  const st = clone(DEF)
  Object.assign(
    st,
    {
      routines: [{ id: 'A', name: 'Push', emoji: 'dumbbell', ex: [] }],
      week: { 1: ['A'], 5: ['A'] },
      dayPlan: {},
      active: null,
      workouts: [],
      weighIn: false,
    },
    extra,
  )
  useStore.setState({ S: st, user: null })
}

beforeEach(() => {
  // Wednesday 16 September 2026, midday.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-09-16T12:00:00'))
  localStorage.clear()
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  document.body.innerHTML = ''
  install()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
  vi.useRealTimers()
})

// The day sheet's note row and the calendar's mark: components/sheets/DayOverrideSheet.note.test.tsx.
// The note sheet itself: components/sheets/DayNoteSheet.test.tsx.
describe('where a noted day shows', () => {
  const notes = withDayNote({}, '2026-09-14', { tag: 'sick', text: 'Flu' }, 5)

  it('the heatmap outlines it and lets you tap it', () => {
    install({ dayNotes: notes })
    const onDay = vi.fn()
    const host = mount(() => createComponent(Heatmap, { S: S(), onDay }))
    const cell = [...host.querySelectorAll<HTMLElement>('.hm-c')].find((c) =>
      c.getAttribute('title')?.startsWith('2026-09-14'),
    )
    expect(requiredTestValue(cell).className).toContain('noted')
    expect(requiredTestValue(cell).getAttribute('title')).toBe('2026-09-14 · Sick · Flu')
    interact(() => {
      requiredTestValue(cell).click()
    })
    expect(onDay).toHaveBeenCalledWith('2026-09-14')
  })

  it('History lists it between the workouts, newest first; a trained day keeps only its workout', () => {
    const w = (id: string, d: string) => ({
      id,
      d,
      start: Date.parse(d + 'T10:00:00'),
      end: Date.parse(d + 'T11:00:00'),
      name: 'Push',
      entries: [],
      prs: [],
    })
    install({
      workouts: [w('a', '2026-09-11'), w('b', '2026-09-15'), w('c', '2026-09-15')],
      dayNotes: { ...notes, ...withDayNote({}, '2026-09-15', { tag: 'rest' }, 6), '2026-09-12': { _ts: 7 } },
    })
    expect(historyRows(S()).map((r) => ('w' in r ? r.w.id : 'note ' + r.d))).toEqual(['c', 'b', 'note 2026-09-14', 'a'])
    const host = mount(() => createComponent(History, {}))
    const row = host.querySelector<HTMLElement>('.day-note-row')
    expect(requiredTestValue(row).textContent).toContain('Sick')
    expect(requiredTestValue(row).textContent).toContain('Flu')
    interact(() => {
      requiredTestValue(row).click()
    })
    expect(useUI.getState().sheets).toHaveLength(1)
  })
})
