/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Weekly sets per muscle in Solid (migration-plan.md, D5a): the Home line, worded as the React one,
// and the sheet with each muscle's range (moved here from WeeklySets.test.tsx).
import { createElement } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { todayISO } from '../lib/format.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import { loadSolidSheets, muscleTargetsSheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
import * as ReactSets from './WeeklySets.tsx'
import { WeeklySetsHomeLine } from './WeeklySets.solid.tsx'

const mounted: TestRoot[] = []
const render = (view: Renderable) => {
  const host = document.createElement('div')
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}
const bench = (n: number) => ({
  id: 'w' + n,
  d: todayISO(),
  start: Date.now(),
  entries: [{ id: '0025', sets: Array.from({ length: n }, () => ({ w: 60, r: 8, done: true })) }],
})
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState({ S: { ...structuredClone(DEF), workouts: [bench(12)] }, user: null })
})
afterEach(() => {
  unmountAll(mounted)
  document.body.replaceChildren()
})

describe('weekly sets per muscle (Solid)', () => {
  it('the Home line names the muscle with the most room, opens, and waits for a set this week', () => {
    const S = useStore.getState().S
    const onOpen = vi.fn()
    const host = render(() => <WeeklySetsHomeLine S={S} onOpen={onOpen} />)
    expect(host.textContent).toMatch(/^Most room this week: .+, 0 of \d+–\d+ sets$/)
    expect(host.textContent).toBe(render(createElement(ReactSets.WeeklySetsHomeLine, { S, onOpen })).textContent)
    interact(() => $(host, 'button.wsets-home').click())
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(render(() => <WeeklySetsHomeLine S={{ ...S, workouts: [] }} onOpen={onOpen} />).textContent).toBe('')
  })

  it('a range set in the sheet is the profile’s, and back to the defaults clears it', () => {
    muscleTargetsSheet()
    const host = mountTopSheet(mounted)
    expect($(host, '.wsets-edit').querySelectorAll('.wsets-edit-r .stp')).toHaveLength(2)
    const up = $(host, '[aria-label="Increase Chest: low end"]')
    interact(() => up.click())
    expect(useStore.getState().S.muscleTargets).toEqual({ chest: [11, 20] })
    expect($(host, '[aria-label="Increase Chest: low end"]')).toBe(up)
    interact(() => must(buttonIn(host, 'Back to the defaults')).click())
    expect(useStore.getState().S.muscleTargets).toBeUndefined()
  })
})
