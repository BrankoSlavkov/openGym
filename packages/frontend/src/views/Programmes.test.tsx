import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Plan → Programmes (#159): the list, a starter added, a programme started and ended, the week sheet.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, sheets: [] as import('../store/useUI.ts').SheetEntry['render'][], navs: [] as string[], confirm: null as Parameters<typeof import('../sheets.tsx').confirmSheet>[0] | null, toasts: [] as string[], params: {} ,
snapshot: () => ({
    S: state.S,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const api = {
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => {
      mocks.sheets.push(render)
    },
    toast: (m: string) => mocks.toasts.push(m),
  }
  const useUI = <T,>(sel?: (state: typeof api) => T) => (sel ? sel(api) : api)
  useUI.getState = () => api
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({
  useNavigate: () => (to: string) => mocks.navs.push(to),
  useParams: () => mocks.params,
}))
vi.mock('../sheets.tsx', () => ({
  confirmSheet: (o: null) => {
    mocks.confirm = o
  },
  exportProgrammeFile: vi.fn(),
}))

const { default: Programmes, ProgrammeEdit } = await import('./Programmes.tsx')

// A fixed clock (only Date is faked): Monday 00:30 local, the first minutes of a week, right after
// the EU clock change, where a UTC date would still say Sunday.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 26, 0, 30))
})
afterAll(() => {
  vi.useRealTimers()
})

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    weekStart: 1,
    workouts: [],
    exWeights: {},
    dayPlan: {},
    programmes: {},
    programme: null,
    week: { 1: ['r1'] },
    routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 5, weight: 60 }] }],
  }
  mocks.sheets = []
  mocks.navs = []
  mocks.confirm = null
  mocks.toasts = []
  mocks.params = {}
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const render = (el: React.ReactNode) => act(() => root.render(el))
const button = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes(text))
const click = (el: HTMLElement|null|undefined) => act(() => requiredTestValue(el).click())

describe('the programme list', () => {
  it('adds a starter programme with its own routines and opens it', () => {
    void render(<Programmes />)
    expect(host.textContent).toContain('No programmes yet.')
    void click(button('Strength block, 4 weeks'))
    const [p] = Object.values(requiredTestValue(requiredTestValue(mocks.S).programmes))
    expect(p).toMatchObject({ src: 'strength-4', name: 'Strength block, 4 weeks' })
    expect(p.weeks).toHaveLength(4)
    expect(requiredTestValue(mocks.S).routines).toHaveLength(4)
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['r1'] })
    expect(mocks.navs.at(-1)).toBe('/plan/prog/' + p.id)
  })

  it('makes a new one from the plan you have', () => {
    void render(<Programmes />)
    void click(button('New programme'))
    const [p] = Object.values(requiredTestValue(requiredTestValue(mocks.S).programmes))
    expect(p.days).toEqual({ 1: ['r1'] })
    expect(p.weeks).toHaveLength(4)
  })
})

describe('a programme', () => {
  const seed = () => {
    requiredTestValue(requiredTestValue(mocks.S).routines).push({ id: 'r2', name: 'Legs', ex: [] })
    requiredTestValue(mocks.S).programmes = { P: { id: 'P', name: 'Block', at: 1, days: { 3: ['r2'] }, weeks: [{ rpe: 7 }, {}] } }
    mocks.params = { id: 'P' }
  }

  it('edits and clears the goal on the selected programme', () => {
    seed()
    ;requiredTestValue(requiredTestValue(mocks.S).programmes).P.goal = 'Reach 97 kg'
    void render(<ProgrammeEdit />)
    const field = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Goal"]')
    expect(requiredTestValue(field).value).toBe('Reach 97 kg')
    expect(requiredTestValue(button('Save goal')).disabled).toBe(true)
    const typeGoal = (value: string) =>
      act(() => {
        requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')).set).call(field, value)
        requiredTestValue(field).dispatchEvent(new Event('input', { bubbles: true }))
      })
    void typeGoal('  Reach 97 kg and improve stamina  ')
    void click(button('Save goal'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.goal).toBe('Reach 97 kg and improve stamina')
    void render(<ProgrammeEdit />)
    void typeGoal('')
    void click(button('Save goal'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.goal).toBeUndefined()
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks).toEqual([{ rpe: 7 }, {}])
  })

  it('starts after a confirm, shows where it stands, and ends with the plan back', () => {
    seed()
    void render(<ProgrammeEdit />)
    expect(host.textContent).toContain('We Legs')
    void click(button('Start programme'))
    void act(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    expect(requiredTestValue(mocks.S).week).toEqual({ 3: ['r2'] })
    void render(<ProgrammeEdit />)
    expect(host.textContent).toContain('Week 1 of 2')
    void click(button('End programme'))
    void act(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['r1'] })
    expect(requiredTestValue(mocks.S).programme).toBeNull()
  })

  it('changes its length with the stepper', () => {
    seed()
    void render(<ProgrammeEdit />)
    void click(host.querySelector<HTMLButtonElement>('.prog-weeks button[aria-label="Increase Weeks"]'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks).toEqual([{ rpe: 7 }, {}, {}])
  })

  it('the week sheet sets a deload and an RPE', () => {
    seed()
    ;requiredTestValue(requiredTestValue(mocks.S).programmes).P.days = { 1: ['r1'] }
    void render(<ProgrammeEdit />)
    void click([...host.querySelectorAll<HTMLElement>('.lrow.tap')].find((r) => r.textContent.startsWith('Week 2')))
    const sheet = mocks.sheets.at(-1)
    const close = vi.fn()
    void render(requiredTestValue(sheet)(close))
    void click(host.querySelector<HTMLElement>('[role="switch"]'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[1]).toEqual({ deload: true })
    void render(requiredTestValue(sheet)(close))
    void click(button('RPE 8.5'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[1]).toEqual({ deload: true, rpe: 8.5 })
    // The lift of its routine is there to get a %1RM.
    expect(host.querySelector<HTMLInputElement>('.prog-pct input')).not.toBeNull()
    void render(requiredTestValue(sheet)(close))
    void click(button('Same as last week, a bit heavier'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[1]).toEqual({ rpe: 7 })
  })

  it('delete asks first, and ends it when running', () => {
    seed()
    requiredTestValue(mocks.S).programme = {
      id: 'P',
      startedOn: '2026-10-19',
      cycle: 1,
      bump: 0,
      saved: { week: { 1: ['r1'] }, scheduleMode: null, rotation: null, pass: false },
    }
    void render(<ProgrammeEdit />)
    void click(button('Delete programme'))
    void act(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    expect(requiredTestValue(mocks.S).programmes).toEqual({})
    expect(requiredTestValue(mocks.S).programme).toBeNull()
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['r1'] })
  })
})
