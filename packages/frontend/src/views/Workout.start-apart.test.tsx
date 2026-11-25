// @vitest-environment happy-dom
// The Workout tab's start screen on a weekday trained separately (#908): it offers the next
// session not done yet, not every routine of the day as one combined workout.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Workout from './Workout.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { todayISO } from '../lib/format.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

;(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true

const ex = { id: '0025', sets: 3, reps: 8 }
const morning = { id: 'r-morning', name: 'Morning walk', emoji: '', ex: [ex] }
const gym = { id: 'r-gym', name: 'Chest and back', emoji: '', ex: [ex] }

let root: Root | null = null
let box: HTMLDivElement | null = null

function render(over: Record<string, unknown>) {
  const S = JSON.parse(JSON.stringify(DEF))
  const today = todayISO()
  Object.assign(S, { routines: [morning, gym], dayPlan: { [today]: ['r-morning', 'r-gym'] }, active: null }, over)
  useStore.setState({ S, user: null })
  box = document.createElement('div')
  document.body.appendChild(box)
  root = createRoot(box)
  act(() =>
    root!.render(
      <TestRouter>
        <Workout />
      </TestRouter>,
    ),
  )
  return box
}

const weekday = () => new Date(todayISO() + 'T12:00:00').getDay()
const planCard = (el: HTMLElement) => el.querySelector('.card')?.textContent || ''

afterEach(() => {
  act(() => root?.unmount())
  box?.remove()
  root = null
  box = null
})

describe('Workout start screen, day trained separately', () => {
  it('combines the day when it is not trained separately', () => {
    const el = render({})
    expect(planCard(el)).toContain('Morning walk + Chest and back')
  })

  it('offers only the first session while nothing is done', () => {
    const el = render({ weekApart: { [weekday()]: true } })
    expect(planCard(el)).toContain('Start Morning walk')
    expect(planCard(el)).not.toContain('Chest and back')
  })

  it('moves on to the next session once the first is logged', () => {
    const w = { id: 'w1', d: todayISO(), start: 1, end: 2, routineIds: ['r-morning'], routineId: 'r-morning', name: 'Morning walk', entries: [] }
    const el = render({ weekApart: { [weekday()]: true }, workouts: [w] })
    expect(planCard(el)).toContain('Start Chest and back')
    expect(planCard(el)).not.toContain('Morning walk')
  })
})
