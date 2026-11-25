import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The cardio card with goals of your own (1.4.5): the first one big, the others as small rows, and
// the sheet that adds, changes, moves and removes them.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({ S: null as import('../lib/domain-types.ts').AppState | null }))
vi.mock('../store/useStore.ts', () => ({
  useStore: (selector: (state: { S: import('../lib/domain-types.ts').AppState | null; update: (fn: (state: import('../lib/domain-types.ts').AppState) => void) => void }) => unknown) =>
    selector({
      S: mocks.S,
      update: (fn: (state: import('../lib/domain-types.ts').AppState) => void) => {
        const next = JSON.parse(JSON.stringify(mocks.S))
        fn(next)
        mocks.S = next
      },
    }),
}))
vi.mock('../store/useUI.ts', () => ({ useUI: { getState: () => ({ openSheet: () => {} }) } }))

import CardioWeekCard, { GoalSheet } from './CardioWeek.tsx'
import { cardioGoalsOf } from '../lib/cardio-goals.ts'
import { $ } from '../test-dom.test-util.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
let root: import('react-dom/client').Root, host: HTMLElementTagNameMap['div']
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})
function render(el: React.JSX.Element) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(el))
}
const today = new Date().toISOString().slice(0, 10)
const run = (min: number, km: number) => ({
  id: 'w' + min,
  d: today,
  start: Date.now() - 3600e3,
  end: Date.now(),
  entries: [{ id: '0685', sets: [{ min, km, done: true }] }],
})
const click = (el: HTMLElement|null|undefined) => act(() => requiredTestValue(el).dispatchEvent(new MouseEvent('click', { bubbles: true })))
const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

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
    void act(() => root.unmount())
    host.remove()
    mocks.S = { unit: 'kg', cardioGoals: [{ kind: 'swim', unit: 'km', v: 2 }], workouts: [] }
    render(<CardioWeekCard S={requiredTestValue(mocks.S)} />)
    expect($(host, '.cardio-num').textContent).toBe('0 of 2,000 m')
  })
})

describe('the sheet', () => {
  it('adds a goal of any number of minutes, then a swim in metres', () => {
    mocks.S = { unit: 'kg', workouts: [] }
    render(<GoalSheet />)
    expect(host.textContent).toContain('No goal yet')
    void click(button('Add a goal'))
    const input = host.querySelector<HTMLInputElement>('.stp input')
    expect(requiredTestValue(input).value).toBe('150')
    act(() => {
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      const set = requiredTestValue(Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')).set
      requiredTestValue(set).call(input, '170')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    void click(button('Add'))
    expect(requiredTestValue(mocks.S).cardioGoal).toBe(170)
    expect(cardioGoalsOf(mocks.S)).toEqual([{ kind: 'any', unit: 'min', v: 170 }])
    void click(button('Add a goal'))
    void click(host.querySelector<HTMLElement>('[data-kind="swim"]'))
    void click(button('Distance'))
    expect($<HTMLInputElement>(host, '.stp input').value).toBe('1000')
    expect($(host, '.stp .val i').textContent).toBe('m')
    void click(host.querySelectorAll<HTMLButtonElement>('.stp button')[1])
    void click(button('Add'))
    expect(cardioGoalsOf(mocks.S)).toEqual([
      { kind: 'any', unit: 'min', v: 170 },
      { kind: 'swim', unit: 'km', v: 1.25 },
    ])
  })
  it('moves a goal first and removes one, the old number going with it', () => {
    mocks.S = {
      unit: 'kg',
      cardioGoal: 150,
      cardioGoals: [
        { kind: 'any', unit: 'min', v: 150 },
        { kind: 'ride', unit: 'n', v: 2 },
      ],
      workouts: [],
    }
    render(<GoalSheet />)
    void click(host.querySelectorAll<HTMLElement>('.lrow')[1])
    void click(button('Show first'))
    expect(cardioGoalsOf(mocks.S).map((g) => g.kind)).toEqual(['ride', 'any'])
    void click(host.querySelectorAll<HTMLElement>('.lrow')[1])
    void click(button('Remove goal'))
    expect(cardioGoalsOf(mocks.S)).toEqual([{ kind: 'ride', unit: 'n', v: 2 }])
    expect(requiredTestValue(mocks.S).cardioGoal).toBe(0)
  })
  it('offers distance only where it means something', () => {
    mocks.S = { unit: 'kg', workouts: [] }
    render(<GoalSheet initial={{ at: -1, kind: 'any', unit: 'min', val: 150 }} />)
    expect(button('Distance')).toBeUndefined()
    void click(host.querySelector<HTMLElement>('[data-kind="run"]'))
    expect(button('Distance')).toBeDefined()
    void click(host.querySelector<HTMLElement>('[data-kind="stairs"]'))
    expect(button('Distance')).toBeUndefined()
  })
})
