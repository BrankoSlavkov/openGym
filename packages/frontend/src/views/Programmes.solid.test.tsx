/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Plan → Programmes (#159): the list, a starter added, a programme started and ended, the week sheet.
import type { Element as SolidElement } from 'solid-js'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'

const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    sheets: [] as ((close: () => void) => SolidElement)[],
    navs: [] as string[],
    confirm: null as Parameters<typeof import('../components/sheets/ConfirmSheet.solid.tsx').confirmSheet>[0] | null,
    toasts: [] as string[],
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
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) =>
    selector ? selector(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = mocks.snapshot
  // Not reactive: a test draws the screen again after a write, as the React test did.
  useStore.select = (sel: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => sel(mocks.snapshot())
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const api = {
    openSheet: (_render: unknown, opts?: { view?: (close: () => void) => SolidElement }) => {
      if (opts?.view) mocks.sheets.push(opts.view)
      return { close: vi.fn() }
    },
    toast: (m: string) => mocks.toasts.push(m),
  }
  const useUI = <T,>(sel?: (state: typeof api) => T) => (sel ? sel(api) : api)
  useUI.getState = () => api
  return { useUI }
})
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (to: string) => mocks.navs.push(to) }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', () => ({
  confirmSheet: (o: typeof mocks.confirm) => {
    mocks.confirm = o
  },
}))
vi.mock('../components/sheets/plan-file.ts', () => ({ exportProgrammeFile: vi.fn() }))

const { default: Programmes } = await import('./Programmes.solid.tsx')
const { default: ProgrammeEdit } = await import('./ProgrammeEdit.solid.tsx')

// A fixed clock (only Date is faked): Monday 00:30 local, the first minutes of a week, right after
// the EU clock change, where a UTC date would still say Sunday.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 9, 26, 0, 30))
})
afterAll(() => {
  vi.useRealTimers()
})

let host: HTMLElementTagNameMap['div'], root: TestRoot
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
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const render = (view: SolidView) => interact(() => root.render(view))
const edit = () => render(() => <ProgrammeEdit params={{ id: 'P' }} />)
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes(text))
const click = (el: HTMLElement | null | undefined) => interact(() => requiredTestValue(el).click())

describe('the programme list', () => {
  it('adds a starter programme with its own routines and opens it', () => {
    render(() => <Programmes />)
    expect(host.textContent).toContain('No programmes yet.')
    click(button('Strength block, 4 weeks'))
    const [p] = Object.values(requiredTestValue(requiredTestValue(mocks.S).programmes))
    expect(p).toMatchObject({ src: 'strength-4', name: 'Strength block, 4 weeks' })
    expect(p.weeks).toHaveLength(4)
    expect(requiredTestValue(mocks.S).routines).toHaveLength(4)
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['r1'] })
    expect(mocks.navs.at(-1)).toBe('/plan/prog/' + p.id)
  })

  it('makes a new one from the plan you have', () => {
    render(() => <Programmes />)
    click(button('New programme'))
    const [p] = Object.values(requiredTestValue(requiredTestValue(mocks.S).programmes))
    expect(p.days).toEqual({ 1: ['r1'] })
    expect(p.weeks).toHaveLength(4)
  })
})

describe('a programme', () => {
  const seed = () => {
    requiredTestValue(requiredTestValue(mocks.S).routines).push({ id: 'r2', name: 'Legs', ex: [] })
    requiredTestValue(mocks.S).programmes = {
      P: { id: 'P', name: 'Block', at: 1, days: { 3: ['r2'] }, weeks: [{ rpe: 7 }, {}] },
    }
  }

  it('edits and clears the goal on the selected programme', () => {
    seed()
    requiredTestValue(requiredTestValue(mocks.S).programmes).P.goal = 'Reach 97 kg'
    edit()
    const field = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Goal"]')
    expect(requiredTestValue(field).value).toBe('Reach 97 kg')
    expect(requiredTestValue(button('Save goal')).disabled).toBe(true)
    // The field of the screen as drawn now (a redraw makes a new one).
    const typeGoal = (value: string) =>
      interact(() => typeInto(host.querySelector('textarea[aria-label="Goal"]'), value))
    typeGoal('  Reach 97 kg and improve stamina  ')
    click(button('Save goal'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.goal).toBe('Reach 97 kg and improve stamina')
    edit()
    typeGoal('')
    click(button('Save goal'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.goal).toBeUndefined()
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks).toEqual([{ rpe: 7 }, {}])
  })

  it('starts after a confirm, shows where it stands, and ends with the plan back', () => {
    seed()
    edit()
    expect(host.textContent).toContain('We Legs')
    click(button('Start programme'))
    interact(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    expect(requiredTestValue(mocks.S).week).toEqual({ 3: ['r2'] })
    edit()
    expect(host.textContent).toContain('Week 1 of 2')
    click(button('End programme'))
    interact(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['r1'] })
    expect(requiredTestValue(mocks.S).programme).toBeNull()
  })

  it('changes its length with the stepper', () => {
    seed()
    edit()
    click(host.querySelector<HTMLButtonElement>('.prog-weeks button[aria-label="Increase Weeks"]'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks).toEqual([{ rpe: 7 }, {}, {}])
  })

  it('the week sheet sets a deload and an RPE', () => {
    seed()
    requiredTestValue(requiredTestValue(mocks.S).programmes).P.days = { 1: ['r1'] }
    edit()
    click([...host.querySelectorAll<HTMLElement>('.lrow.tap')].find((r) => r.textContent.startsWith('Week 2')))
    const sheet = mocks.sheets.at(-1)
    const close = vi.fn()
    render(() => requiredTestValue(sheet)(close))
    click(host.querySelector<HTMLElement>('[role="switch"]'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[1]).toEqual({ deload: true })
    render(() => requiredTestValue(sheet)(close))
    click(button('RPE 8.5'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[1]).toEqual({ deload: true, rpe: 8.5 })
    // The lift of its routine is there to get a %1RM.
    expect(host.querySelector<HTMLInputElement>('.prog-pct input')).not.toBeNull()
    render(() => requiredTestValue(sheet)(close))
    click(button('Same as last week, a bit heavier'))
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
    edit()
    click(button('Delete programme'))
    interact(() => requiredTestValue(requiredTestValue(mocks.confirm).onConfirm)())
    expect(requiredTestValue(mocks.S).programmes).toEqual({})
    expect(requiredTestValue(mocks.S).programme).toBeNull()
    expect(requiredTestValue(mocks.S).week).toEqual({ 1: ['r1'] })
  })
})

describe('the Solid screens', () => {
  const run = () => ({
    id: 'P',
    startedOn: '2026-10-26',
    cycle: 1,
    bump: 0,
    saved: { week: { 1: ['r1'] }, scheduleMode: null, rotation: null, pass: false },
  })
  const seed = () => {
    requiredTestValue(mocks.S).programmes = {
      P: { id: 'P', name: 'Block', at: 1, days: { 1: ['r1'] }, weeks: [{}, {}] },
    }
  }

  it('says when the programme is gone', () => {
    edit()
    expect(host.textContent).toContain('This programme is gone.')
    click(host.querySelector<HTMLElement>('[data-back]'))
    expect(mocks.navs.at(-1)).toBe('/plan/programmes')
  })

  it('renames it as you type, and an empty name is Programme', () => {
    seed()
    edit()
    const name = host.querySelector<HTMLInputElement>('input[aria-label="Name"]')
    expect(requiredTestValue(name).value).toBe('Block')
    interact(() => typeInto(name, 'Summer block'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.name).toBe('Summer block')
    interact(() => typeInto(name, '  '))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.name).toBe('Programme')
  })

  it('shows the running one on the list, and pauses it', () => {
    seed()
    requiredTestValue(mocks.S).programme = run()
    render(() => <Programmes />)
    expect(host.querySelector('.prog-run')?.textContent).toContain('Running now')
    expect(host.textContent).toContain('2 weeks · running')
    click(button('Pause'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programme).pausedOn).toBe('2026-10-26')
  })

  it('saves a %1RM once it is one, and clears a half-typed one on leaving', () => {
    seed()
    edit()
    click([...host.querySelectorAll<HTMLElement>('.lrow.tap')].find((r) => r.textContent.startsWith('Week 1')))
    const sheet = requiredTestValue(mocks.sheets.at(-1))
    render(() => sheet(vi.fn()))
    const field = () => host.querySelector<HTMLInputElement>('.prog-pct input')
    interact(() => typeInto(field(), '7'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[0]).toEqual({})
    interact(() => typeInto(field(), '75'))
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[0]).toEqual({ t: { '0025': { pct: 75 } } })
    render(() => sheet(vi.fn()))
    expect(host.textContent).toContain('%1RM per lift')
    interact(() => typeInto(field(), '7'))
    interact(() => requiredTestValue(field()).dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(requiredTestValue(field()).value).toBe('')
    expect(requiredTestValue(requiredTestValue(mocks.S).programmes).P.weeks[0]).toEqual({})
  })
})
