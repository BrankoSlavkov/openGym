/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Plan → Schedule → a weekday (v1.3.11): one picker for the whole day. Tapping a routine puts it
// on the day or takes it off again, so two make a combined day (in the order tapped); "Rest day"
// clears the day and closes; the sheet stays open for a second pick until Done. The weekday key
// is dropped rather than left as an empty list. (Was sheets.day-assign.test.tsx.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { dayAssignSheet } from './DayAssignSheet.solid.tsx'
import { buttonIn, mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const clone = (v: ProfileState): ProfileState => JSON.parse(JSON.stringify(v))
const mounted: TestRoot[] = []
let host: HTMLDivElement

const open = (day: number) => {
  dayAssignSheet(day)
  host = mountTopSheet(mounted)
}
const row = (name: string) =>
  [...host.querySelectorAll<HTMLElement>('.item')].find((el) => el.querySelector('.tt')?.textContent === name)
const tap = (el: HTMLElement | undefined) => interact(() => el!.click())
const week = () => useStore.getState().S.week

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
  const S = clone(useStore.getState().S)
  S.routines = [
    { id: 'push', name: 'Push', ex: [{ id: '0025' }] },
    { id: 'core', name: 'Core', ex: [] },
  ]
  S.week = { 1: ['push'] }
  useStore.setState({ S, user: null })
})
afterEach(() => unmountAll(mounted))

describe('the weekday picker', () => {
  it('ticks what is on the day and adds a second routine for a combined day, staying open', () => {
    open(1)
    expect(host.querySelector('h3')!.textContent).toBe('Monday')
    expect(row('Push')!.getAttribute('aria-pressed')).toBe('true')
    expect(row('Core')!.getAttribute('aria-pressed')).toBe('false')
    tap(row('Core'))
    expect(week()[1]).toEqual(['push', 'core'])
    expect(useUI.getState().sheets.length).toBe(1)
    expect(row('Core')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('takes a routine off again, and drops the day once nothing is left', () => {
    open(1)
    tap(row('Push'))
    expect(week()).not.toHaveProperty('1')
    expect(row('Rest day')!.querySelector('.menu-on')!.className).toContain('is-on')
  })

  it('Rest day clears a combined day and closes', () => {
    useStore.getState().update((s) => {
      s.week[1] = ['push', 'core']
    })
    open(1)
    tap(row('Rest day'))
    expect(week()).not.toHaveProperty('1')
    expect(useUI.getState().sheets.length).toBe(0)
  })

  it('plans an empty day and closes on Done', () => {
    open(3)
    tap(row('Core'))
    expect(week()[3]).toEqual(['core'])
    interact(() => buttonIn(host, 'Done')!.click())
    expect(useUI.getState().sheets.length).toBe(0)
  })
})

describe('a day trained separately (#908)', () => {
  it('offers Together or Separately once two routines share the day', () => {
    open(1)
    expect(host.textContent).not.toContain('Train them')
    tap(row('Core'))
    expect(host.textContent).toContain('Train them')
    const seg = (text: string) =>
      [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === text)!
    interact(() => seg('Separately').click())
    expect(useStore.getState().S.weekApart).toEqual({ 1: true })
    expect(host.textContent).toContain('Each one is its own workout')
    interact(() => seg('Together').click())
    expect(useStore.getState().S.weekApart).toEqual({})
    expect(host.textContent).toContain('One workout, one after the other.')
  })
})
