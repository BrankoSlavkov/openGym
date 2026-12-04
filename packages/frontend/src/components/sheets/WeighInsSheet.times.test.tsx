import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// #859 (Borgna02): several weigh-ins a day, each with its time. The log sheet has a time field,
// the list shows every weigh-in of a day with its time under the day's value, and each one can
// be edited or deleted (with Undo) on its own.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { bwSheet } from './BwSheet.tsx'
import { weighInsSheet } from './WeighInsSheet.tsx'
import { readingsOf, settleAll, timeOf } from '../../lib/weigh-ins.ts'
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
    | (
        | { d: string; w: number; t: number; ins?: undefined }
        | { d: string; w: number; t: number; ins: { id: string; at: string; w: number; t: number }[] }
      )[],
) => JSON.parse(JSON.stringify(v))
const mounted: TestRoot[] = []
const mountTopSheet = () => mountSheet(mounted)
const button = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
const setValue = (input: Element | null, value: string) => {
  // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
  const set = requiredTestValue(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')).set
  interact(() => {
    requiredTestValue(set).call(input, value)
    requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const D = '2026-09-09'
const LOG = [
  { d: '2026-09-07', w: 80.5, t: 3 },
  {
    d: D,
    w: 79.5,
    t: 30,
    ins: [
      { id: 'am', at: '07:10', w: 79.5, t: 10 },
      { id: 'pm', at: '21:30', w: 80.6, t: 30 },
    ],
  },
]
const S = () => useStore.getState().S
const dayOf = (d: string) => S().bodyweight.find((b) => b.d === d)

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  document.body.innerHTML = ''
  const st = clone(DEF)
  Object.assign(st, { unit: 'kg', bodyweight: clone(LOG), weekStart: 1, targetW: null })
  useStore.setState({ S: st, user: null })
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('the log sheet', () => {
  it('starts on now, and a second weigh-in today joins the first', () => {
    bwSheet()
    const log = mountTopSheet()
    const time = log.querySelector<HTMLInputElement>('input[type="time"]')
    expect(requiredTestValue(time).value).toBe(timeOf(Date.now()))
    setValue(time, '06:30')
    interact(() => {
      requiredTestValue(button(log, 'Save')).click()
    })
    bwSheet()
    const again = mountTopSheet()
    setValue(again.querySelector<HTMLInputElement>('input[type="time"]'), '22:00')
    interact(() => {
      requiredTestValue(button(again, 'Save')).click()
    })
    expect(readingsOf(dayOf(todayISO())).map((r) => r.at)).toEqual(['06:30', '22:00'])
  })

  it('the check-in before a workout saves at now, with no time to pick', () => {
    bwSheet({ required: true })
    const log = mountTopSheet()
    expect(log.querySelector<HTMLInputElement>('input[type="time"]')).toBeNull()
    interact(() => {
      requiredTestValue(button(log, 'Save & start workout')).click()
    })
    expect(readingsOf(dayOf(todayISO()))[0].at).toBe(timeOf(Date.now()))
  })

  it('takes a weight an assistant heard', () => {
    bwSheet({ initial: 77.26 })
    expect(requiredTestValue(mountTopSheet().querySelector<HTMLInputElement>('.bw-read input')).value).toContain('77.3')
  })
})

describe('the weigh-ins list', () => {
  it("lists each weigh-in of a day with its time, under the day's value", () => {
    weighInsSheet()
    const host = mountTopSheet()
    expect(host.textContent).toContain('3 weigh-ins')
    const day = host.querySelector<HTMLElement>(`[data-day="${D}"]`)
    expect(requiredTestValue(day).textContent).toContain('Morning value 79.5 kg')
    expect(
      [...requiredTestValue(day).querySelectorAll<HTMLElement>('[data-reading]')].map((r) => r.dataset.reading),
    ).toEqual(['am', 'pm'])
    expect(requiredTestValue(day).textContent).toContain('07:10')
    expect(requiredTestValue(day).textContent).toContain('21:30')
  })

  it("names the day's value by the setting", () => {
    useStore.setState({
      S: { ...S(), bwDaily: 'avg', bodyweight: S().bodyweight.map((b) => (b.d === D ? { ...b, w: 80.05 } : b)) },
    })
    weighInsSheet()
    expect(requiredTestValue(mountTopSheet().querySelector<HTMLElement>(`[data-day="${D}"]`)).textContent).toContain(
      'Day average 80.1 kg',
    )
  })

  it('deletes one weigh-in of a day, and Undo brings it back', () => {
    weighInsSheet()
    const host = mountTopSheet()
    interact(() => {
      requiredTestValue(
        host.querySelector<HTMLElement>('[data-reading="am"] button[aria-label^="Delete weigh-in, "]'),
      ).click()
    })
    const ask = mountTopSheet()
    expect(ask.textContent).toContain('07:10')
    interact(() => {
      requiredTestValue(button(ask, 'Delete')).click()
    })
    expect(readingsOf(dayOf(D)).map((r) => r.id)).toEqual(['pm'])
    expect(requiredTestValue(dayOf(D)).w).toBe(80.6)
    interact(() => {
      useUI.getState().runToastAction()
    })
    expect(readingsOf(dayOf(D)).map((r) => r.id)).toEqual(['am', 'pm'])
    expect(requiredTestValue(dayOf(D)).w).toBe(79.5)
  })

  it('opens one weigh-in to change its weight and time', () => {
    weighInsSheet()
    const host = mountTopSheet()
    interact(() => {
      requiredTestValue(host.querySelector<HTMLElement>('[data-reading="pm"] .bw-when-btn')).click()
    })
    const edit = mountTopSheet()
    expect(requiredTestValue(edit.querySelector('h3')).textContent).toBe('Edit weigh-in')
    expect(requiredTestValue(edit.querySelector<HTMLInputElement>('input[type="time"]')).value).toBe('21:30')
    setValue(edit.querySelector<HTMLInputElement>('input[type="time"]'), '20:45')
    interact(() => {
      requiredTestValue(button(edit, '+1')).click()
    })
    interact(() => {
      requiredTestValue(button(edit, 'Save')).click()
    })
    expect(readingsOf(dayOf(D)).map((r) => [r.id, r.at, r.w])).toEqual([
      ['am', '07:10', 79.5],
      ['pm', '20:45', 81.6],
    ])
    expect(useUI.getState().toastMsg).toBe('Weigh-in updated')
  })
})

describe('Settings: daily value', () => {
  // What the Settings row does in one update: the setting, and every day settled to it. Only the
  // number moves: no weigh-in counts as edited, so nothing outranks a real edit on another device.
  it('a change of the setting settles every day at once, without stamping any as edited', () => {
    useStore.getState().update((s) => {
      s.bwDaily = 'last'
      settleAll(s, 'last')
    })
    expect(requiredTestValue(dayOf(D)).w).toBe(80.6)
    expect(requiredTestValue(dayOf(D)).t).toBe(30)
    expect(readingsOf(dayOf(D)).map((r) => r.t)).toEqual([10, 30])
  })
})
