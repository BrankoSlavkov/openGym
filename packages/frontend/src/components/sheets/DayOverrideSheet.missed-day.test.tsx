import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// #284: "I forgot to check in, so it appears later in the history as a missed day." A planned day
// in the past with nothing logged offers to log it, from the week strip and the calendar (both
// open the day sheet), and what gets logged is built like any session of that plan.
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSheets } from './sheets-lazy.ts'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { dayOverrideSheet } from './DayOverrideSheet.tsx'
import { finishWorkout } from '../../sheets.ts'
import { logPastWorkoutSheet } from './LogPastWorkout.tsx'
import { markAllSetsDone } from '../../lib/backfill.ts'
import { EXDB } from '../../lib/exercises-data.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet as mountSheet } from './top-sheet.test-util.ts'

const BENCH = '0025'
const ROW = requiredTestValue(EXDB.find((e) => e.id !== BENCH && e.bp === 'back' && e.eq === 'barbell')).id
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

const mountTopSheet = () => mountSheet(mounted)
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
// Mounted before the click's own interact(): a render nested inside it lands only once it is over.
function tapInTopSheet(text: string | undefined) {
  const target = button(mountTopSheet(), requiredTestValue(text))
  expect(target, text).toBeTruthy()
  interact(() => {
    requiredTestValue(target).click()
  })
}

function install(extra = {}) {
  const st = clone(DEF)
  Object.assign(
    st,
    {
      routines: [
        { id: 'A', name: 'Push', emoji: 'dumbbell', ex: [{ id: BENCH, sets: 2, reps: 10, weight: 50, mode: 'reps' }] },
        { id: 'B', name: 'Pull', emoji: 'dumbbell', ex: [{ id: ROW, sets: 3, reps: 8, weight: 40, mode: 'reps' }] },
      ],
      // Monday trains both routines as one session, Friday just the first.
      week: { 1: ['A', 'B'], 5: ['A'] },
      dayPlan: {},
      active: null,
      workouts: [],
      weighIn: false,
    },
    extra,
  )
  useStore.setState({ S: st, user: null })
}

// The workout sheets open from the lazy Solid chunk (B5).
beforeAll(() => loadSheets())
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

describe('logging a missed planned day', () => {
  it('is offered on a past planned day with nothing logged, and nowhere else', () => {
    const offered = (iso: string) => {
      useUI.setState({ sheets: [] })
      dayOverrideSheet(iso)
      return !!button(mountTopSheet(), 'Log this workout')
    }
    expect(offered('2026-09-14')).toBe(true) // Monday, missed
    expect(offered('2026-09-15')).toBe(false) // Tuesday, a rest day
    expect(offered('2026-09-16')).toBe(false) // today: that is still a Start
    expect(offered('2026-09-18')).toBe(false) // Friday, still to come
    install({ workouts: [{ id: 'w', d: '2026-09-11', start: 1, end: 2, name: 'Push', entries: [], prs: [] }] })
    expect(offered('2026-09-11')).toBe(false) // last Friday, logged
    install({ dayPlan: { '2026-09-14': 'rest' } })
    expect(offered('2026-09-14')).toBe(false) // Monday moved to rest
  })

  it('opens "Log a past workout" on that day with the day\'s routines, as one session', () => {
    dayOverrideSheet('2026-09-14')
    tapInTopSheet('Log this workout')
    // the day sheet made way for the log sheet
    expect(useUI.getState().sheets).toHaveLength(1)
    const host = mountTopSheet()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Log a past workout')
    expect(requiredTestValue(host.querySelector<HTMLInputElement>('[data-datefield]')).value).toBe('2026-09-14')
    expect(host.textContent).toContain('Push + Pull')
    interact(() => {
      requiredTestValue(button(host, 'Continue')).click()
    })

    const A = S().active
    expect(A).toMatchObject({
      d: '2026-09-14',
      name: 'Push + Pull',
      routineIds: ['A', 'B'],
      backfill: { durationMin: 60, replaceId: null },
    })
    // built the way a live session of that plan is: each entry stamped with its routine and plan
    expect(requiredTestValue(A).entries.map((e) => [e.id, e.rid, e.planned?.sets, e.planned?.reps])).toEqual([
      [BENCH, 'A', 2, 10],
      [ROW, 'B', 3, 8],
    ])
  })

  it('offers a single planned routine as the routine itself', () => {
    dayOverrideSheet('2026-09-11')
    tapInTopSheet('Log this workout')
    tapInTopSheet('Continue')
    expect(S().active).toMatchObject({ d: '2026-09-11', name: 'Push', routineIds: ['A'] })
  })

  it('files a completed workout on that date once its sets are marked done', () => {
    dayOverrideSheet('2026-09-14')
    tapInTopSheet('Log this workout')
    tapInTopSheet('Continue')
    interact(() => {
      useStore.getState().update((s) => {
        requiredTestValue(s.active).entries = markAllSetsDone(requiredTestValue(s.active).entries)
      })
    })
    interact(() => finishWorkout())
    expect(S().active).toBeNull()
    const [w] = S().workouts
    expect(w).toMatchObject({ d: '2026-09-14', routineIds: ['A', 'B'] })
    // Nothing logged before it: every loaded lift in it leads, and gets its badge the way Save in
    // the editor would give it one (QA 1.3.9 — a backfilled finish used to award none).
    expect(w.prs).toEqual(
      requiredTestValue(w.entries)
        .filter((e) => requiredTestValue(e.sets).some((x) => requiredTestValue(x.w) > 0))
        .map((e) => e.id),
    )
    expect(new Date(requiredTestValue(w.start)).getHours()).toBe(18)
    expect(requiredTestValue(w.entries).map((e) => [e.rid, requiredTestValue(e.sets).every((s) => s.done)])).toEqual([
      ['A', true],
      ['B', true],
    ])
    expect(requiredTestValue(w.entries)[0].planned).toMatchObject({ sets: 2, reps: 10 })
  })

  // Review of #284: Monday missed, the routine trained again on Tuesday, Monday logged on
  // Wednesday. Built from the whole log, Monday opened at the weight Tuesday had progressed to and
  // was saved with it, filed ahead of Tuesday: a spike on the chart and a best set dated a day early.
  it('builds a missed day from the sessions before it, not from one logged after it', () => {
    const pushed = (id: string, d: string, w: number) => ({
      id,
      d,
      start: new Date(d + 'T18:00:00').getTime(),
      end: new Date(d + 'T19:00:00').getTime(),
      name: 'Push',
      routineIds: ['A'],
      prs: [],
      entries: [
        {
          id: BENCH,
          rid: 'A',
          target: { sets: 2, reps: 10, weight: w, mode: 'reps' },
          planned: { sets: 2, reps: 10, weight: 50 },
          sets: [
            { w, r: 10, done: true },
            { w, r: 10, done: true },
          ],
        },
      ],
    })
    install({ workouts: [pushed('fri', '2026-09-11', 50), pushed('tue', '2026-09-15', 52.5)] })
    dayOverrideSheet('2026-09-14')
    tapInTopSheet('Log this workout')
    tapInTopSheet('Continue')
    const bench = requiredTestValue(S().active).entries.find((e) => e.id === BENCH)
    expect(
      requiredTestValue(requiredTestValue(bench).sets)
        .filter((s) => s.phase !== 'warmup')
        .map((s) => s.w),
    ).toEqual([52.5, 52.5])
    expect(requiredTestValue(requiredTestValue(bench).target).weight).toBe(52.5)
  })

  it('still refuses while a workout is running', () => {
    const toast = vi.fn()
    useUI.setState({ toast })
    install({ active: { id: 'live', entries: [] } })
    dayOverrideSheet('2026-09-14')
    tapInTopSheet('Log this workout')
    expect(toast).toHaveBeenCalledWith('Finish the current workout first.')
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('treats a click event from the History button as no day at all', () => {
    logPastWorkoutSheet({ type: 'click', target: null })
    const host = mountTopSheet()
    expect(requiredTestValue(host.querySelector<HTMLInputElement>('[data-datefield]')).value).toBe('2026-09-15')
    expect(host.textContent).toContain('Freestyle')
  })
})

// QA 1.3.9: a past workout finished with no badges, while the same sets saved from the editor
// earned them. Both now go through rebuildPrHistory: the logged day gains the badge it leads with
// against what came before it, and a later session it outdoes loses its own.
describe('badges on a workout logged into the past', () => {
  const pushed = (id: string, d: string, w: number, prs: string[] = []) => ({
    id,
    d,
    start: new Date(d + 'T18:00:00').getTime(),
    end: new Date(d + 'T19:00:00').getTime(),
    name: 'Push',
    routineIds: ['A'],
    prs,
    entries: [
      { id: BENCH, rid: 'A', target: { sets: 1, reps: 10, weight: w, mode: 'reps' }, sets: [{ w, r: 10, done: true }] },
    ],
  })
  it('awards what the day leads with and takes the badge from a later session it outdoes', () => {
    install({ workouts: [pushed('fri', '2026-09-11', 50, [BENCH]), pushed('tue', '2026-09-15', 52.5, [BENCH])] })
    dayOverrideSheet('2026-09-14')
    tapInTopSheet('Log this workout')
    tapInTopSheet('Continue')
    interact(() => {
      useStore.getState().update((s) => {
        requiredTestValue(s.active).entries = markAllSetsDone(requiredTestValue(s.active).entries).map((e) =>
          e.id === BENCH
            ? { ...e, sets: requiredTestValue(e.sets).map((x) => (x.phase === 'warmup' ? x : { ...x, w: 60 })) }
            : e,
        )
      })
    })
    interact(() => finishWorkout())
    const byDay = Object.fromEntries(S().workouts.map((w) => [w.d, w.prs]))
    expect(byDay['2026-09-14']).toContain(BENCH)
    expect(byDay['2026-09-15']).not.toContain(BENCH) // 52.5 no longer leads what came before it
    expect(byDay['2026-09-11']).toContain(BENCH)
    // The summary names it.
    expect(mountTopSheet().textContent).toContain('New PR:')
  })
})
