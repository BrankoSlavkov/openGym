import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Plan → Schedule → a weekday (v1.3.11): one picker for the whole day. Tapping a routine puts it
// on the day or takes it off again, so two make a combined day (in the order tapped); "Rest day"
// clears the day and closes; the sheet stays open for a second pick until Done. The weekday key
// is dropped rather than left as an empty list.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { dayAssignSheet } from './sheets.tsx'

const clone = (v: ProfileState) => JSON.parse(JSON.stringify(v))
let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root

const renderTop = () => {
  const sheet = useUI.getState().sheets.at(-1)
  void act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
}
const row = (name: string) => [...host.querySelectorAll<HTMLElement>('.item')].find((el) => el.querySelector<HTMLElement>('.tt')?.textContent === name)
const tap = (el: HTMLElement|undefined) => {
  void act(() => requiredTestValue(el).click())
  if (useUI.getState().sheets.length) renderTop()
}
const week = () => useStore.getState().S.week

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useUI.setState({ sheets: [], toastMsg: '' })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  const S = clone(useStore.getState().S)
  S.routines = [
    { id: 'push', name: 'Push', emoji: null, ex: [{ id: '0025' }] },
    { id: 'core', name: 'Core', emoji: null, ex: [] },
  ]
  S.week = { 1: ['push'] }
  useStore.setState({ S, user: null })
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

describe('the weekday picker', () => {
  it('ticks what is on the day and adds a second routine for a combined day, staying open', () => {
    dayAssignSheet(1)
    renderTop()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h3')).textContent).toBe('Monday')
    expect(requiredTestValue(row('Push')).getAttribute('aria-pressed')).toBe('true')
    expect(requiredTestValue(row('Core')).getAttribute('aria-pressed')).toBe('false')
    tap(row('Core'))
    expect(week()[1]).toEqual(['push', 'core'])
    expect(useUI.getState().sheets.length).toBe(1)
    expect(requiredTestValue(row('Core')).getAttribute('aria-pressed')).toBe('true')
  })

  it('takes a routine off again, and drops the day once nothing is left', () => {
    dayAssignSheet(1)
    renderTop()
    tap(row('Push'))
    expect(week()).not.toHaveProperty('1')
    expect(requiredTestValue(requiredTestValue(row('Rest day')).querySelector<HTMLElement>('.menu-on')).className).toContain('is-on')
  })

  it('Rest day clears a combined day and closes', () => {
    useStore.getState().update((s) => {
      s.week[1] = ['push', 'core']
    })
    dayAssignSheet(1)
    renderTop()
    tap(row('Rest day'))
    expect(week()).not.toHaveProperty('1')
    expect(useUI.getState().sheets.length).toBe(0)
  })

  it('plans an empty day and closes on Done', () => {
    dayAssignSheet(3)
    renderTop()
    tap(row('Core'))
    expect(week()[3]).toEqual(['core'])
    const done = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Done')
    void act(() => requiredTestValue(done).click())
    expect(useUI.getState().sheets.length).toBe(0)
  })
})

describe('a day trained separately (#908)', () => {
  it('offers Together or Separately once two routines share the day', () => {
    dayAssignSheet(1)
    renderTop()
    expect(host.textContent).not.toContain('Train them')
    tap(row('Core'))
    expect(host.textContent).toContain('Train them')
    void act(() => requiredTestValue([...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === 'Separately')).click())
    renderTop()
    expect(useStore.getState().S.weekApart).toEqual({ 1: true })
    void act(() => requiredTestValue([...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === 'Together')).click())
    renderTop()
    expect(useStore.getState().S.weekApart).toEqual({})
  })
})
