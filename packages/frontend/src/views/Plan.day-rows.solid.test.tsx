/** @jsxImportSource @solidjs/web */
import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Plan → Schedule → This week (v1.3.11): one row per weekday, whatever is on it. #276 had moved
// "add a second routine" into a small ＋ in a planned day's header; the day's own picker now does
// all of it (one routine, several for a combined day, or a rest day), so every day is one
// tappable row that opens it, planned or not. The Coach, once a banner over the week, is the
// last entry of the Plan menu.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Plan from './Plan.solid.tsx'
import { dayAssignSheet } from '../components/sheets/solid-sheets-lazy.ts'
import { menuSheet } from '../components/sheets/MenuSheet.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    coach: false,
    nav: null as null | import('vite-plus/test').Mock<(...args: unknown[]) => unknown>,
    snapshot: () => ({
      S: state.S,
      user: null,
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
  useStore.select = (sel: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => sel(mocks.snapshot())
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (...a: unknown[]) => mocks.nav?.(...a) }))
vi.mock('../lib/coach.ts', () => ({ coachAvailable: () => mocks.coach }))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  dayAssignSheet: vi.fn(),
  starterPlanSheet: vi.fn(),
}))
vi.mock('../components/sheets/MenuSheet.solid.tsx', async (orig) => ({ ...(await orig<object>()), menuSheet: vi.fn() }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', async (orig) => ({
  ...(await orig<object>()),
  confirmSheet: vi.fn(),
}))
vi.mock('../components/sheets/plan-file.ts', async (orig) => ({
  ...(await orig<object>()),
  planHasRoutines: (s: import('../lib/domain-types.ts').AppState) => (s.routines || []).some((r) => r.ex.length),
  exportPlanFile: vi.fn(),
  importPlanFile: vi.fn(),
}))
vi.mock('./plan/react-plan-parts.ts', async (orig) => ({ ...(await orig<object>()), printWholePlan: vi.fn() }))

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.removeItem('gym_plan_view')
  mocks.coach = false
  mocks.nav = vi.fn()
  mocks.S = {
    unit: 'kg',
    workouts: [],
    exWeights: {},
    week: { 1: ['r1'] },
    dayPlan: {},
    routines: [
      { id: 'r1', name: 'Push', emoji: legacyMissingEmoji, ex: [] },
      { id: 'r2', name: 'Pull', emoji: legacyMissingEmoji, ex: [] },
    ],
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <Plan />))
const day = (name: string) => host.querySelector<HTMLElement>(`.plan-day[aria-label="${name}"]`)

describe('Plan — the weekday rows', () => {
  it('a planned day is one row with no buttons of its own; a tap opens the day’s picker', () => {
    void mount()
    const monday = day('Monday')
    expect(requiredTestValue(requiredTestValue(monday).querySelector<HTMLElement>('.tt')).textContent).toBe('Push')
    expect(requiredTestValue(monday).querySelectorAll<HTMLButtonElement>('button').length).toBe(0)
    void interact(() => requiredTestValue(monday).click())
    expect(dayAssignSheet).toHaveBeenCalledWith(1)
  })

  it('an empty day is a rest day that asks to be planned, and opens the same picker', () => {
    void mount()
    const tuesday = day('Tuesday')
    expect(requiredTestValue(tuesday).textContent).toContain('Rest day')
    expect(requiredTestValue(tuesday).textContent).toContain('Tap to plan something')
    void interact(() => requiredTestValue(tuesday).click())
    expect(dayAssignSheet).toHaveBeenCalledWith(2)
  })

  it('opens on the keyboard too', () => {
    void mount()
    interact(() => {
      requiredTestValue(day('Friday')).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(dayAssignSheet).toHaveBeenCalledWith(5)
  })
})

describe('Plan — the menu', () => {
  const openMenu = () => {
    void interact(() =>
      requiredTestValue(host.querySelector<HTMLButtonElement>('button[aria-label="Plan options"]')).click(),
    )
    return requiredTestValue(vi.mocked(menuSheet).mock.calls.at(-1))[0]
  }

  const coachButton = () =>
    [...host.querySelectorAll<HTMLButtonElement>('.hdr button')].find((b) => b.textContent === 'Coach')

  it('has its own Coach button in the header when the Coach is available, not a menu entry', () => {
    mocks.coach = true
    void mount()
    expect(host.textContent).not.toContain('Plan design and reviews')
    expect(
      requiredTestValue(openMenu().items)
        .filter((value) => !!value)
        .map((i) => requiredTestValue(i).label),
    ).not.toContain('Coach')
    void interact(() => requiredTestValue(coachButton()).click())
    expect(mocks.nav).toHaveBeenCalledWith('/coach')
  })

  it('leaves the Coach out where it is not available', () => {
    void mount()
    expect(coachButton()).toBeUndefined()
    expect(
      requiredTestValue(openMenu().items)
        .filter((value) => !!value)
        .map((i) => requiredTestValue(i).label),
    ).not.toContain('Coach')
  })

  it('greys out share and print while there is nothing to share, and says why', () => {
    void mount()
    const menu = openMenu()
    const item = (label: string) =>
      requiredTestValue(menu.items)
        .filter((value) => !!value)
        .find((i) => i && i.label === label)
    expect(requiredTestValue(item('Export plan file')).disabled).toBe(true)
    expect(requiredTestValue(item('Print / Save as PDF')).disabled).toBe(true)
    expect(requiredTestValue(item('Import a plan file')).disabled).toBeFalsy()
    expect(menu.subtitle).toContain('Add an exercise to a routine first')
  })
})
