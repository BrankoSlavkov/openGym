import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Weekly sets per muscle against a target range: the Home line and the ranges sheet (the Stats
// bars are tested with the Muscles card, views/Stats.redesign.test.jsx).
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'
import { WeeklySetsHomeLine, muscleTargetsSheet } from './WeeklySets.tsx'
import { $ } from '../test-dom.test-util.ts'

const BENCH = '0025'
const mounted: Root[] = []
const render = (el: React.ReactNode) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(el))
  return host
}
const bench = (n: number) => ({
  id: 'w' + n,
  d: todayISO(),
  start: Date.now(),
  entries: [{ id: BENCH, sets: Array.from({ length: n }, () => ({ w: 60, r: 8, done: true })) }],
})
beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useUI.setState({ sheets: [] })
  useStore.setState({ S: { ...structuredClone(DEF), workouts: [bench(12)] }, user: null })
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('weekly sets per muscle', () => {
  it('the Home line names the muscle with the most room, and says nothing before a set this week', () => {
    let host = render(<WeeklySetsHomeLine S={useStore.getState().S} onOpen={() => {}} />)
    expect(host.textContent).toMatch(/^Most room this week: .+, 0 of \d+–\d+ sets$/)
    host = render(<WeeklySetsHomeLine S={{ ...useStore.getState().S, workouts: [] }} onOpen={() => {}} />)
    expect(host.textContent).toBe('')
  })
  it('a range set in the sheet is the profile’s, and back to the defaults clears it', () => {
    muscleTargetsSheet()
    const sheet = useUI.getState().sheets.at(-1)
    const host = render(requiredTestValue(sheet).render(() => {}))
    void act(() => $(host, '[aria-label="Increase Chest: low end"]').click())
    expect(useStore.getState().S.muscleTargets).toEqual({ chest: [11, 20] })
    act(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Back to the defaults')).click())
    expect(useStore.getState().S.muscleTargets).toBeUndefined()
  })

  it('the sheet keeps both steppers together', () => {
    muscleTargetsSheet()
    const sheet = render(
      requiredTestValue(useUI
        .getState()
        .sheets.at(-1))
        .render(() => {}),
    )
    const edit = sheet.querySelector<HTMLElement>('.wsets-edit')
    expect(requiredTestValue(edit).querySelectorAll<HTMLElement>('.wsets-edit-r .stp')).toHaveLength(2)
  })
})
