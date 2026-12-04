import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// Discord 'Weight': "click on the body weight log to see the weight history and weekly average".
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { bwSheet } from './BwSheet.tsx'
import { weighInsSheet } from './WeighInsSheet.tsx'
import { pickDate } from '../DateField.test-util.ts'
import { todayISO } from '../../lib/format.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet as mountSheet } from './top-sheet.test-util.ts'

const clone = (
  v:
    | Pick<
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
      >
    | { d: string; w: number; t: number }[],
) => JSON.parse(JSON.stringify(v))
const mounted: TestRoot[] = []
const mountTopSheet = () => mountSheet(mounted)
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

// Two Monday-started weeks: 31 Aug – 6 Sep and 7 – 13 Sep 2026.
const LOG = [
  { d: '2026-09-01', w: 81, t: 1 },
  { d: '2026-09-03', w: 80, t: 2 },
  { d: '2026-09-07', w: 80.5, t: 3 },
  { d: '2026-09-09', w: 79.5, t: 4 },
  { d: '2026-09-13', w: 79, t: 5 },
]
function install(extra = {}) {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', bodyweight: clone(LOG), weekStart: 1, targetW: null }, extra)
  useStore.setState({ S, user: null })
}

beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
  install()
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('weigh-ins sheet', () => {
  it("lists every weigh-in under its week, newest first, with the week's average and change", () => {
    weighInsSheet()
    const host = mountTopSheet()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Weigh-ins')
    expect(host.textContent).toContain('5 weigh-ins')
    expect(host.querySelector<HTMLElement>('.chart svg')).toBeTruthy()
    const weeks = [...host.querySelectorAll<HTMLElement>('[data-week]')]
    expect(weeks.map((w) => w.dataset.week)).toEqual(['2026-09-07', '2026-08-31'])
    expect(weeks[0].textContent).toContain('Average 79.7 kg')
    expect(weeks[0].textContent).toContain('0.8') // down from 80.5 the week before
    expect(weeks[1].textContent).toContain('Average 80.5 kg')
    expect(weeks[0].querySelectorAll<HTMLButtonElement>('button[aria-label^="Delete weigh-in, "]')).toHaveLength(3)
    // Every weigh-in's bin says which one it deletes (P4): no two share a name.
    const bins = [...host.querySelectorAll<HTMLButtonElement>('button[aria-label^="Delete weigh-in, "]')].map((b) =>
      b.getAttribute('aria-label'),
    )
    expect(new Set(bins).size).toBe(bins.length)
    expect(weeks[1].querySelectorAll<HTMLButtonElement>('button[aria-label^="Delete weigh-in, "]')).toHaveLength(2)
  })

  it('follows a Sunday week start', () => {
    install({ weekStart: 0 })
    weighInsSheet()
    expect([...mountTopSheet().querySelectorAll<HTMLElement>('[data-week]')].map((w) => w.dataset.week)).toEqual([
      '2026-09-13',
      '2026-09-06',
      '2026-08-30',
    ])
  })

  // The list is months of history scrolled on a phone: a stray tap on a trash button there must
  // not take a past weigh-in with it, so the list asks first.
  it('deletes a weigh-in from the list once that is confirmed', () => {
    weighInsSheet()
    const host = mountTopSheet()
    interact(() => {
      requiredTestValue(
        host.querySelector<HTMLButtonElement>('[data-week="2026-08-31"] button[aria-label^="Delete weigh-in, "]'),
      ).click()
    })
    expect(useStore.getState().S.bodyweight).toHaveLength(5)
    expect(useUI.getState().sheets).toHaveLength(2)
    const ask = mountTopSheet()
    expect(requiredTestValue(ask.querySelector<HTMLElement>('h3')).textContent).toBe('Delete weigh-in?')
    expect(ask.textContent).toContain('80 kg')
    interact(() => {
      requiredTestValue(button(ask, 'Delete')).click()
    })
    expect(useStore.getState().S.bodyweight.map((b) => b.d)).toEqual([
      '2026-09-01',
      '2026-09-07',
      '2026-09-09',
      '2026-09-13',
    ])
    expect(host.textContent).toContain('4 weigh-ins')
  })

  it('keeps the weigh-in when the question is cancelled', () => {
    weighInsSheet()
    const host = mountTopSheet()
    interact(() => {
      requiredTestValue(
        host.querySelector<HTMLButtonElement>('[data-week="2026-08-31"] button[aria-label^="Delete weigh-in, "]'),
      ).click()
    })
    const ask = mountTopSheet()
    interact(() => {
      requiredTestValue(button(ask, 'Cancel')).click()
    })
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(useStore.getState().S.bodyweight).toHaveLength(5)
  })

  // The log sheet's recent three are the ones just typed: a typo there still goes in one tap.
  it("still deletes one of the log sheet's recent weigh-ins in one tap", () => {
    bwSheet()
    const log = mountTopSheet()
    interact(() => {
      requiredTestValue(log.querySelector<HTMLButtonElement>('button[aria-label^="Delete weigh-in, "]')).click()
    })
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(useStore.getState().S.bodyweight).toHaveLength(4)
  })

  it('has an empty state', () => {
    install({ bodyweight: [] })
    weighInsSheet()
    const host = mountTopSheet()
    expect(host.querySelector<HTMLElement>('.empty')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.chart')).toBeNull()
  })

  it('is reached from the log sheet once there are more weigh-ins than its recent three', () => {
    bwSheet()
    const log = mountTopSheet()
    expect(log.querySelectorAll<HTMLButtonElement>('button[aria-label^="Delete weigh-in, "]')).toHaveLength(3)
    const all = button(log, 'All weigh-ins')
    expect(all).toBeTruthy()
    interact(() => {
      requiredTestValue(all).click()
    })
    expect(requiredTestValue(mountTopSheet().querySelector<HTMLElement>('h3')).textContent).toBe('Weigh-ins')

    useUI.setState({ sheets: [] })
    install({ bodyweight: clone(LOG).slice(0, 2) })
    bwSheet()
    expect(button(mountTopSheet(), 'All weigh-ins')).toBeUndefined()
  })
})

// A weigh-in can be logged for an earlier day, the way measurements can.
describe('log sheet date', () => {
  const setDate = (host: HTMLDivElement, value: string) =>
    pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), value)

  it('logs a weigh-in for an earlier day, in date order', () => {
    bwSheet()
    const log = mountTopSheet()
    setDate(log, '2026-09-05')
    interact(() => {
      requiredTestValue(button(log, 'Save')).click()
    })
    const bw = useStore.getState().S.bodyweight
    expect(bw.map((b) => b.d)).toEqual([
      '2026-09-01',
      '2026-09-03',
      '2026-09-05',
      '2026-09-07',
      '2026-09-09',
      '2026-09-13',
    ])
    expect(bw.find((b) => b.d === '2026-09-05')).toMatchObject({ w: 79 })
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  // #859: a day can hold several weigh-ins. An earlier day starts on 08:00 when its own has no time.
  it('adds a second weigh-in to an earlier day, at 08:00, and the day keeps its morning value', () => {
    bwSheet()
    const log = mountTopSheet()
    setDate(log, '2026-09-03')
    expect(requiredTestValue(log.querySelector<HTMLInputElement>('input[type="time"]')).value).toBe('08:00')
    interact(() => {
      requiredTestValue(button(log, 'Save')).click()
    })
    const day = useStore.getState().S.bodyweight.find((b) => b.d === '2026-09-03')
    expect(requiredTestValue(requiredTestValue(day).ins).map((r) => [r.at, r.w])).toEqual([
      [null, 80],
      ['08:00', 79],
    ])
    expect(requiredTestValue(day).w).toBe(80)
    expect(useStore.getState().S.bodyweight).toHaveLength(5)
    expect(useUI.getState().toastMsg).toBe('Weight saved')
  })

  it('does not take a day after today', () => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    bwSheet()
    const log = mountTopSheet()
    expect(
      setDate(
        log,
        d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
      ),
    ).toBe(false)
    expect(requiredTestValue(log.querySelector<HTMLInputElement>('[data-datefield]')).value).toBe(todayISO())
  })

  it('has no date on the weigh-in before a workout', () => {
    bwSheet({ required: true })
    expect(mountTopSheet().querySelector<HTMLInputElement>('[data-datefield]')).toBeNull()
  })
})
