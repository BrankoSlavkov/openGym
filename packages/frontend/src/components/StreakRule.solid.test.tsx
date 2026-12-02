/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Picking the freeze rule (components/StreakRule.jsx): the Settings sheet says "From now on" before
// it saves and saves from this week on; a new profile's Home card saves its first pick for every
// week; the how-to and the calendar's week line follow the rule.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, freshState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, weekKey } from '../lib/format.ts'
import { StreakRuleSheet } from './StreakRuleSheet.solid.tsx'
import { StreakRuleWelcome } from './StreakRuleWelcome.solid.tsx'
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

describe('Settings: the rule sheet', () => {
  it('shows the rule in force, says "From now on" for a new pick, and saves it from this week', () => {
    let closed = false
    const el = mount(() => (
      <StreakRuleSheet
        close={() => {
          closed = true
        }}
      />
    ))
    expect($(el, '[data-rule="generous"]').getAttribute('aria-checked')).toBe('true')
    expect($(el, '[data-rule-note]').textContent).toBe('Your rule right now: Generous.')
    const save = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Save')
    expect(requiredTestValue(save).disabled).toBe(true)
    interact(() => $(el, '[data-rule="gentle"]').click())
    expect($(el, '[data-rule-note]').textContent).toBe('From now on: Gentle. Weeks already counted stay as they are.')
    interact(() => requiredTestValue(save).click())
    expect(useStore.getState().S.streakRule).toEqual({
      rule: 'gentle',
      since: thisWeek,
      history: [{ rule: 'generous', since: null }],
    })
    expect(closed).toBe(true)
  })

  it('after a switch it says since when', () => {
    useStore.getState().update((s) => {
      s.streakRule = { rule: 'off', since: thisWeek, history: [] }
    })
    const el = mount(() => <StreakRuleSheet close={() => {}} />)
    expect($(el, '[data-rule-note]').textContent).toMatch(/^No freezes since the week of /)
  })
})

describe('a new profile picks once', () => {
  it('freshState asks, existing profiles do not', () => {
    expect(freshState().streakRuleAsk).toBe(true)
    expect(freshState().streakRule).toBeUndefined()
    expect((DEF as import('../store/useStore.ts').ProfileState).streakRuleAsk).toBeUndefined()
  })

  it('Gentle is ready, and the first pick judges every week', () => {
    useStore.getState().update((s) => {
      s.streakRuleAsk = true
    })
    const el = mount(() => <StreakRuleWelcome />)
    expect($(el, '[data-rule="gentle"]').getAttribute('aria-checked')).toBe('true')
    expect(el.querySelectorAll<HTMLElement>('[role="radio"]')).toHaveLength(3)
    interact(() => $(el, '[data-rule="off"]').click())
    interact(() => requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Save')).click())
    const S = useStore.getState().S
    expect(S.streakRule).toEqual({ rule: 'off', since: null, history: [] })
    expect(S.streakRuleAsk).toBeUndefined()
  })
})
