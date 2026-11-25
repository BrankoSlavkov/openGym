import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
/* Body measurements, used the way a person uses them: choose the fields, log a check-in, see it,
 * correct it, delete it. Until this file the screen had no test at all (3.7 % of its lines run,
 * test report 2026-10-15) while lib/measurements.js was well covered, so a broken save button or
 * a cm/in mix-up on the form would have shipped green.
 */
import React from 'react'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('../lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api.ts')>()),
  api: vi.fn(() => Promise.reject(new Error('offline'))),
  beacon: vi.fn(),
}))

import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'
import Measurements, { measurementLogSheet } from './Measurements.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const clone = (v: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(v))
const mounted: TestRoot[] = []
function render(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(<TestRouter>{el}</TestRouter>))
  return host
}
const topSheet = () => {
  const s = useUI.getState().sheets.at(-1)
  return s ? render(s.render(() => useUI.getState().closeSheet(s.id))) : null
}
const setValue = (input: { dispatchEvent: (arg0: Event) => void }, v: string) =>
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')).set).call(input, v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
const field = (host: HTMLDivElement|null, label: string) =>
  requiredTestValue([...requiredTestValue(host).querySelectorAll<HTMLElement>('.measure-field')].find((l) => l.textContent.startsWith(label))).querySelector('input')
const click = (host: HTMLDivElement|null, text: string) =>
  interact(() => {
    ;requiredTestValue([...requiredTestValue(host).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === text)).click()
  })
const toast = () => useUI.getState().toastMsg
const entries = () => useStore.getState().S.measurements

function seed(extra = {}) {
  useStore.setState({
    S: Object.assign(
      clone(DEF),
      { unit: 'kg', measurementEnabled: ['waist', 'chest', 'bodyFat'], measurements: [] },
      extra,
    ),
    user: null,
  })
}

beforeEach(() => {
  localStorage.clear()
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('logging body measurements', () => {
  it('a check-in typed in cm is saved for today and shows on the screen', () => {
    seed()
    const screen = render(<Measurements />)
    expect(screen.textContent).toContain('No measurements yet')
    void interact(() => measurementLogSheet())
    const form = topSheet()
    setValue(requiredTestValue(field(form, 'Waist')), '84.5')
    setValue(requiredTestValue(field(form, 'Body fat')), '18')
    click(form, 'Save')
    expect(entries()).toHaveLength(1)
    expect(entries()[0]).toMatchObject({ d: todayISO(), waist: 84.5, bodyFat: 18, chest: null })
    expect(screen.textContent).toContain('84.5')
    expect(screen.textContent).not.toContain('No measurements yet')
  })

  it('in lb a waist typed in inches is stored in cm and read back in inches', () => {
    seed({ unit: 'lb' })
    void interact(() => measurementLogSheet())
    const form = topSheet()
    setValue(requiredTestValue(field(form, 'Waist')), '34')
    click(form, 'Save')
    expect(entries()[0].waist).toBeCloseTo(34 * 2.54, 1) // kept to a millimetre
    const screen = render(<Measurements />)
    expect(screen.textContent).toMatch(/34\s*in/)
  })

  it('refuses an empty check-in and a body fat over 100 %, and saves nothing', () => {
    seed()
    void interact(() => measurementLogSheet())
    const form = topSheet()
    click(form, 'Save')
    expect(toast()).toMatch(/at least one measurement/)
    setValue(requiredTestValue(field(form, 'Body fat')), '140')
    click(form, 'Save')
    expect(toast()).toMatch(/between 0 and 100/)
    expect(entries()).toEqual([])
  })

  it('a second check-in on the same day is refused: the day is edited instead, and stays one entry', () => {
    const day = todayISO()
    seed({ measurements: [{ d: day, t: 1, waist: 90, chest: null, bodyFat: null, other: [] }] })
    void interact(() => measurementLogSheet())
    let form = topSheet()
    setValue(requiredTestValue(field(form, 'Waist')), '88')
    click(form, 'Save')
    expect(entries()).toHaveLength(1)
    expect(entries()[0].waist).toBe(90)
    // Editing the day: the form opens with what was logged, and the change replaces it.
    void interact(() => measurementLogSheet(day))
    form = topSheet()
    expect(requiredTestValue(field(form, 'Waist')).value).toBe('90')
    setValue(requiredTestValue(field(form, 'Waist')), '88')
    click(form, 'Save')
    expect(entries()).toHaveLength(1)
    expect(entries()[0].waist).toBe(88)
  })

  it('deleting a check-in asks first and then removes only that day', () => {
    seed({
      measurements: [
        { d: '2026-09-01', t: 1, waist: 92, chest: null, bodyFat: null, other: [] },
        { d: '2026-09-15', t: 2, waist: 90, chest: null, bodyFat: null, other: [] },
      ],
    })
    const screen = render(<Measurements />)
    // Each day's button says its date (P4), so the two are told apart.
    const del = screen.querySelectorAll<HTMLButtonElement>('button[aria-label$=": Delete"]')
    expect(del).toHaveLength(2)
    expect(new Set([...del].map((b) => b.getAttribute('aria-label'))).size).toBe(2)
    void interact(() => del[0].click()) // newest first: 2026-09-15
    expect(entries()).toHaveLength(2) // nothing gone before the answer
    click(topSheet(), 'Delete')
    expect(entries().map((e) => e.d)).toEqual(['2026-09-01'])
  })
})
