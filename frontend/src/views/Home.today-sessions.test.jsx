// @vitest-environment happy-dom
// Home lists each of today's sessions on its own row (lib/today-sessions.js). A session finished
// today never starts again from Home: its row opens the logged workout in the editor.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'
import { startFlow } from '../sheets.jsx'
import { todayISO } from '../lib/format.js'
import Home from './Home.jsx'

const nav = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))
vi.mock('../sheets.jsx', () => ({
  starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(), dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: () => '', weighInsSheet: vi.fn(), workoutDetailSheet: vi.fn(),
}))

const routines = [
  { id: 'atg', name: 'ATG', emoji: null, ex: [{ id: '0025', sets: [{ w: 0, r: 10 }] }] },
  { id: 'fn', name: 'Functional', emoji: null, ex: [{ id: '0025', sets: [{ w: 0, r: 10 }] }] },
]
const today = todayISO()
const logged = (id, rid, start) => ({ id, d: today, start, end: start + 1000, routineIds: [rid], name: routines.find(r => r.id === rid).name, entries: [] })

let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  nav.mockClear(); startFlow.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const setS = (over = {}) => useStore.setState(s => ({
  S: { ...s.S, routines, week: {}, queue: null, dayPlan: { [today]: ['fn', 'atg'] }, workouts: [], active: null, weighIn: false, ...over },
  user: null,
}))
const mount = () => act(() => root.render(<Home />))
const rows = () => [...host.querySelectorAll('.today-row')]
const titles = () => rows().map(r => r.querySelector('.ttl').textContent)
const tap = el => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })

describe('Home: two sessions in one day', () => {
  it('shows each planned session on its own row and starts only that one', () => {
    setS(); mount()
    expect(titles()).toEqual(['Functional · rescheduled', 'ATG · rescheduled'])
    tap(rows()[1])
    expect(startFlow).toHaveBeenCalledWith(['atg'])
  })

  it('a finished session shows as done next to the one still to do', () => {
    setS({ workouts: [logged('w1', 'fn', Date.now() - 7200000)] }); mount()
    expect(titles()).toEqual(['ATG · rescheduled', 'Functional (done)'])
  })

  it('both finished: two done rows, and tapping one edits it instead of starting it again', () => {
    setS({ workouts: [logged('w1', 'fn', Date.now() - 7200000), logged('w2', 'atg', Date.now() - 3600000)] }); mount()
    expect(titles()).toEqual(['Functional (done)', 'ATG (done)'])
    tap(rows()[1])
    expect(startFlow).not.toHaveBeenCalled()
    expect(useStore.getState().S.active?.editingWorkoutId).toBe('w2')
    expect(nav).toHaveBeenCalledWith('/workout')
  })
})
