/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The daily-form check-in before a workout (v1.4.5, lib/daily-form.ts): only when switched on,
// every answer optional, "go lighter" offered on a rough day and never picked for you.
// (Was sheets.daily-checkin.test.tsx; the check-in sheet is Solid, migration-plan.md B8.)
import { requiredTestValue } from '../../test-required.ts'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { loadSolidSheets } from '../sheets/solid-sheets-lazy.ts'
import { mountTopSheet as mountSheet, unmountAll } from '../sheets/top-sheet.test-util.ts'
import { startFlow } from './start-flow.ts'

const BENCH = '0025'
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
const button = (host: Element | null, text: string) =>
  [...requiredTestValue(host).querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const pip = (host: HTMLDivElement, row: number, n: number) =>
  host.querySelectorAll<HTMLElement>('.dfc-scale')[row].querySelectorAll('button')[n - 1]

function install(extra = {}) {
  const st = clone(DEF)
  Object.assign(
    st,
    {
      routines: [{ id: 'A', name: 'Push', emoji: 'dumbbell', ex: [{ id: BENCH, sets: 3, reps: 5, weight: 80 }] }],
      week: {},
      dayPlan: {},
      active: null,
      workouts: [],
      weighIn: false,
    },
    extra,
  )
  useStore.setState({ S: st, user: null })
}

beforeAll(() => loadSolidSheets())
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-06T12:00:00'))
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
})
afterEach(() => {
  unmountAll(mounted)
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('the daily check-in on Start', () => {
  it('is not there until it is switched on: Start starts', () => {
    install()
    interact(() => startFlow(['A']))
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(S().active).not.toBeNull()
  })

  it('switched on, it asks first; Skip starts the session as planned and stores nothing', () => {
    install({ dailyForm: true })
    interact(() => startFlow(['A']))
    expect(S().active).toBeNull()
    const host = mountTopSheet()
    expect(host.querySelectorAll<HTMLElement>('.dfc-scale')).toHaveLength(4)
    void interact(() => requiredTestValue(button(host, 'Skip for today')).click())
    expect(S().active).not.toBeNull()
    expect(S().dayForm).toEqual({})
  })

  it('a good day: the answers are kept for today and nothing about the session changes', () => {
    install({ dailyForm: true })
    interact(() => startFlow(['A']))
    const host = mountTopSheet()
    void interact(() => pip(host, 0, 4).click())
    void interact(() => pip(host, 1, 5).click())
    expect(host.querySelector<HTMLElement>('.dfc-light')).toBeNull()
    void interact(() => requiredTestValue(button(host, 'Start workout')).click())
    expect(S().dayForm['2026-11-06']).toMatchObject({ sleep: 4, energy: 5 })
    const work = requiredTestValue(requiredTestValue(S().active).entries[0].sets).filter((r) => !isWarmupRow(r))
    expect(work.every((r) => r.w === 80)).toBe(true)
    expect(requiredTestValue(S().active).noProg).toBeUndefined()
  })

  it('a rough day offers lighter, as planned stays the default, and picking it lightens today only', () => {
    install({ dailyForm: true })
    interact(() => startFlow(['A']))
    const host = mountTopSheet()
    void interact(() => pip(host, 0, 1).click())
    void interact(() => pip(host, 1, 2).click())
    const light = host.querySelector<HTMLElement>('.dfc-light')
    expect(light).not.toBeNull()
    expect(
      requiredTestValue(light).querySelector<HTMLElement>('[aria-checked="true"], .on, [aria-pressed="true"]')
        ?.textContent || 'As planned',
    ).toMatch(/As planned/)
    void interact(() => requiredTestValue(button(light, 'One set fewer')).click())
    void interact(() => requiredTestValue(button(host, 'Start workout')).click())
    expect(S().dayForm['2026-11-06']).toMatchObject({ sleep: 1, energy: 2, lighter: 'sets' })
    expect(
      requiredTestValue(requiredTestValue(S().active).entries[0].sets).filter((r) => !isWarmupRow(r)),
    ).toHaveLength(2)
    expect(requiredTestValue(S().active).noProg).toBe(true)
    expect(S().routines[0].ex[0].sets).toBe(3)
    expect(useUI.getState().toastMsg).toMatch(/one set fewer/i)
  })

  it('asks once a day: the second workout of the day starts straight away', () => {
    install({ dailyForm: true, dayForm: { '2026-11-06': { energy: 3, _ts: 1 } } })
    interact(() => startFlow(['A']))
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(S().active).not.toBeNull()
  })

  it('never with the Health module off', () => {
    install({ dailyForm: true, modules: { health: false } })
    interact(() => startFlow(['A']))
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
