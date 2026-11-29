// @vitest-environment happy-dom
// Weekly sets per muscle against a target range: the Home line (the ranges sheet is Solid:
// WeeklySets.solid.test.tsx; the Stats bars are tested with the Muscles card, Stats.redesign.test).
import React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { todayISO } from '../lib/format.ts'
import { WeeklySetsHomeLine } from './WeeklySets.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const BENCH = '0025'
const mounted: TestRoot[] = []
const render = (el: React.ReactNode) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
const bench = (n: number) => ({
  id: 'w' + n,
  d: todayISO(),
  start: Date.now(),
  entries: [{ id: BENCH, sets: Array.from({ length: n }, () => ({ w: 60, r: 8, done: true })) }],
})
beforeEach(() => {
  useStore.setState({ S: { ...structuredClone(DEF), workouts: [bench(12)] }, user: null })
})
afterEach(() => {
  interact(() => {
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
})
