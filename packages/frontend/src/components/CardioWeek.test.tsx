import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The cardio card with goals of your own (1.4.5): the first one big, the others as small rows (the
// sheet that changes them is Solid: CardioWeek.solid.test.tsx).
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ S: null as import('../lib/domain-types.ts').AppState | null }))
import CardioWeekCard from './CardioWeek.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot, host: HTMLElementTagNameMap['div']
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})
function render(el: React.JSX.Element) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => root.render(el))
}
const today = new Date().toISOString().slice(0, 10)
const run = (min: number, km: number) => ({
  id: 'w' + min,
  d: today,
  start: Date.now() - 3600e3,
  end: Date.now(),
  entries: [{ id: '0685', sets: [{ min, km, done: true }] }],
})

describe('the card', () => {
  it('shows an old minutes goal the way it did', () => {
    mocks.S = { unit: 'kg', cardioGoal: 150, workouts: [run(45, 7)] }
    render(<CardioWeekCard S={requiredTestValue(mocks.S)} />)
    expect($(host, '.cardio-num').textContent).toBe('45 of 150 min')
    expect($(host, '[role="progressbar"]').getAttribute('aria-valuenow')).toBe('45')
    expect(host.querySelectorAll<HTMLElement>('.cardio-bar')).toHaveLength(8)
    expect(host.querySelector<HTMLElement>('.cardio-goals')).toBeNull()
  })
  it('puts the first goal big and the others in small rows, in the profile unit', () => {
    mocks.S = {
      unit: 'lb',
      cardioGoal: 150,
      cardioGoals: [
        { kind: 'run', unit: 'km', v: 16.093 },
        { kind: 'any', unit: 'min', v: 150 },
        { kind: 'run', unit: 'n', v: 3 },
      ],
      workouts: [run(45, 8.047)],
    }
    render(<CardioWeekCard S={requiredTestValue(mocks.S)} />)
    expect($(host, '.cardio-kind').textContent).toBe('Run')
    expect($(host, '.cardio-num').textContent).toBe('5 of 10 mi')
    const rows = [...host.querySelectorAll<HTMLElement>('.cardio-goal-row')]
    expect(rows.map((r) => $(r, '.cg-num').textContent)).toEqual(['45 of 150 min', '1 of 3 sessions'])
    expect(host.querySelectorAll<HTMLElement>('.cardio-bar')).toHaveLength(8)
    expect(host.textContent).toContain('Goals')
  })
  it('stays away with no cardio and no goal, and shows with a goal alone', () => {
    mocks.S = { unit: 'kg', workouts: [] }
    render(<CardioWeekCard S={requiredTestValue(mocks.S)} />)
    expect(host.querySelector<HTMLElement>('[data-cardio-week]')).toBeNull()
    void interact(() => root.unmount())
    host.remove()
    mocks.S = { unit: 'kg', cardioGoals: [{ kind: 'swim', unit: 'km', v: 2 }], workouts: [] }
    render(<CardioWeekCard S={requiredTestValue(mocks.S)} />)
    expect($(host, '.cardio-num').textContent).toBe('0 of 2,000 m')
  })
})
