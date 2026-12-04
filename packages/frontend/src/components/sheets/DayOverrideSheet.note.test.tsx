import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// #261: the day sheet offers a note on today and past days with nothing logged, opens one that is
// there, and the calendar marks a noted day (moved from sheets.day-note.test.tsx, B2; the heatmap
// and History cases stay there).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { withDayNote } from '../../lib/day-notes.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { calendarSheet } from './CalendarSheet.tsx'
import { dayOverrideSheet } from './DayOverrideSheet.tsx'
import { mountTopSheet as mountSheet } from './top-sheet.test-util.ts'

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
const mounted: TestRoot[] = []
const mountTopSheet = () => mountSheet(mounted)
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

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

describe('the day sheet offers a note', () => {
  const offered = (iso: string) => {
    useUI.setState({ sheets: [] })
    dayOverrideSheet(iso)
    return mountTopSheet().textContent.includes('Add a note for this day')
  }
  it('on today and past days with nothing logged, never on a future day or a trained one', () => {
    expect(offered('2026-09-14')).toBe(true) // Monday, missed
    expect(offered('2026-09-15')).toBe(true) // Tuesday, a rest day: any day can say why
    expect(offered('2026-09-16')).toBe(true) // today
    expect(offered('2026-09-18')).toBe(false) // Friday, still to come
    install({ workouts: [{ id: 'w', d: '2026-09-14', start: 1, end: 2, name: 'Push', entries: [], prs: [] }] })
    expect(offered('2026-09-14')).toBe(false)
  })

  it('shows a note that is there, and opens it for editing', () => {
    install({ dayNotes: withDayNote({}, '2026-09-14', { tag: 'sick', text: 'Flu' }, 5) })
    dayOverrideSheet('2026-09-14')
    const host = mountTopSheet()
    expect(host.textContent).toContain('Sick')
    expect(host.textContent).toContain('Flu')
    expect(host.textContent).not.toContain('Add a note for this day')
    interact(() => {
      requiredTestValue(host.querySelector<HTMLElement>('.day-note-row')).click()
    })
    expect(useUI.getState().sheets).toHaveLength(2)
    const note = mountTopSheet()
    expect(requiredTestValue(note.querySelector('textarea')).value).toBe('Flu')
    expect(requiredTestValue(button(note, 'Sick')).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('where a noted day shows', () => {
  const notes = withDayNote({}, '2026-09-14', { tag: 'sick', text: 'Flu' }, 5)

  it('the calendar marks it, with the note as its tooltip and a legend entry', () => {
    install({ dayNotes: notes })
    calendarSheet('2026-09-01')
    const host = mountTopSheet()
    const cell = [...host.querySelectorAll<HTMLElement>('.cal-d')].find((b) => b.textContent === '14')
    expect(requiredTestValue(cell).className).toContain('noted')
    expect(requiredTestValue(requiredTestValue(cell).querySelector('i')).className).toBe('noted')
    expect(requiredTestValue(cell).getAttribute('title')).toBe('Sick · Flu')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.cal-legend')).textContent).toContain('Day note')
    // a month without notes has no legend entry for them
    install()
    useUI.setState({ sheets: [] })
    calendarSheet('2026-09-01')
    expect(requiredTestValue(mountTopSheet().querySelector<HTMLElement>('.cal-legend')).textContent).not.toContain(
      'Day note',
    )
  })
})
