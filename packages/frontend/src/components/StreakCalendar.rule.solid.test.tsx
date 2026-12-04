/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Picking the freeze rule (components/StreakRule.jsx): the Settings sheet says "From now on" before
// it saves and saves from this week on; a new profile's Home card saves its first pick for every
// week; the how-to and the calendar's week line follow the rule.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, weekKey } from '../lib/format.ts'
import { StreakHowTo, WeekNote } from './StreakCalendar.solid.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
const mount = (node: SolidView) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
const thisWeek = weekKey(todayISO(), 1)

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState({ S: { ...structuredClone(DEF), weekStart: 1 }, user: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('the words follow the rule', () => {
  it('the how-to per rule', () => {
    expect(mount(() => <StreakHowTo onDone={() => {}} rule="generous" />).textContent).toMatch(/You can bank 2\./)
    expect(mount(() => <StreakHowTo onDone={() => {}} rule="gentle" />).textContent).toMatch(
      /You can bank 1\..*Two missed weeks in a row, and it starts over\./,
    )
    const off = mount(() => <StreakHowTo onDone={() => {}} rule="off" />).textContent
    expect(off).toMatch(/No freezes on your rule/)
    expect(off).not.toMatch(/bank/)
  })

  it('a week judged by a later pick says from when', () => {
    useStore.getState().update((s) => {
      s.streakRule = { rule: 'gentle', since: thisWeek, history: [{ rule: 'generous', since: null }] }
    })
    const after = mount(() => (
      <WeekNote wk={thisWeek} entry={{ s: 'open', run: 3, bank: 0, earned: false, rule: 'gentle' }} />
    ))
    expect($(after, '.wk-note-r').textContent).toMatch(/From the week of .* on: Gentle\./)
    const before = mount(() => (
      <WeekNote wk="2026-01-05" entry={{ s: 'on', run: 3, bank: 0, earned: true, rule: 'generous' }} />
    ))
    expect(before.querySelector<HTMLElement>('.wk-note-r')).toBe(null)
  })
})
