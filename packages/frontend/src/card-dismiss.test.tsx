import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Card dismiss pass (1.4.4): a card or row that opens something and also holds a control of its own
// (the recap's ×, the streak's weekly-sets line, Add to my plan, the picker's quick add, Plan, a past
// workout's picture, the routine editor's rail) is not itself a button. Its primary is a real button
// stretched over it (.tap-main) and the other control is a sibling above it. A tap on the control
// does only that control's job, a tap on the card opens it, and nothing interactive sits inside
// anything interactive (the axe rule "nested-interactive", checked here in the DOM).
import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { todayISO } from './lib/format.ts'
import { RecapHomeCard } from './components/Recap.tsx'
import { exercisePicker, workoutDetailSheet } from './sheets.tsx'
import { calendarSheet, loadSolidSheets } from './components/sheets/solid-sheets-lazy.ts'
import Library from './views/Library.solid.tsx'
import MuscleExplorer from './components/MuscleExplorer.tsx'
import MuscleExplorerSolid from './components/MuscleExplorer.solid.tsx'
import { createComponent } from 'solid-js'
import Home from './views/Home.solid.tsx'
import { setNav } from './lib/nav.ts'
import { $ } from './test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const { navSpy } = vi.hoisted(() => ({ navSpy: vi.fn() }))
vi.mock('./router/hooks.tsx', () => ({
  useNavigate: () => navSpy,
  useLocation: () => ({ pathname: '/', state: null, search: '' }),
  useSearchParams: () => [new URLSearchParams()],
}))
vi.mock('./components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<typeof import('./components/sheets/solid-sheets-lazy.ts')>()),
  calendarSheet: vi.fn(),
}))

const BENCH = '0025'
const INTERACTIVE =
  'button, a[href], input, select, textarea, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [tabindex]:not([tabindex="-1"])'
/** Every interactive element that sits inside another one: what axe calls nested-interactive. */
const nestedInteractive = (root: HTMLDivElement) =>
  [...root.querySelectorAll<HTMLElement>(INTERACTIVE)]
    .filter((el) => el.parentElement?.closest(INTERACTIVE) && root.contains(el.parentElement.closest(INTERACTIVE)))
    .map((el) => `${el.tagName.toLowerCase()}.${el.className} in ${requiredTestValue(requiredTestValue(el.parentElement).closest(INTERACTIVE)).className}`)
/** The name a screen reader reads for a control (aria-labelledby, aria-label, then its text). */
const nameOf = (el: Element|null) =>
  requiredTestValue(el).getAttribute('aria-labelledby')
    ? requiredTestValue(requiredTestValue(el)
        .getAttribute('aria-labelledby'))
        .split(' ')
        .map((id: string) => document.getElementById(id)?.textContent)
        .join(' ')
    : requiredTestValue(el).getAttribute('aria-label') || requiredTestValue(el).textContent.trim()

// The exercise detail and history sheets open from the lazy Solid chunk (B4).
beforeAll(() => loadSolidSheets())

const mounted: TestRoot[] = []
const render = (node: import('./test-mount.ts').Renderable) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
const renderTop = () => {
  const sheet = useUI.getState().sheets.at(-1)
  return render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id)))
}
const sheets = () => useUI.getState().sheets.length
const bench = (d: string, extra = {}) => ({
  id: 'w' + d,
  d,
  start: new Date(d + 'T10:00:00').getTime(),
  end: new Date(d + 'T11:00:00').getTime(),
  prs: [],
  routineIds: [],
  vol: 0,
  entries: [
    {
      id: BENCH,
      target: { mode: 'reps' },
      sets: [
        { w: 100, r: 5, done: true },
        { w: 100, r: 5, done: true },
      ],
    },
  ],
  ...extra,
})

beforeEach(() => {
  navSpy.mockClear()
  vi.mocked(calendarSheet).mockClear()
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
  vi.useRealTimers()
})

describe('the recap card on Home', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-10-26T09:00:00')) // a Monday
    useStore.setState((s) => ({ S: { ...s.S, weekStart: 1, workouts: [bench('2026-10-20'), bench('2026-10-22')] } }))
  })
  it('is not a button: its text is, named by the title, and the × is a sibling', () => {
    const host = render(<RecapHomeCard S={useStore.getState().S} />)
    const card = host.querySelector<HTMLElement>('.recap-card')
    expect(requiredTestValue(card).getAttribute('role')).toBeNull()
    expect(requiredTestValue(card).hasAttribute('tabindex')).toBe(false)
    const main = requiredTestValue(card).querySelector<HTMLElement>('.tap-main')
    expect(requiredTestValue(main).tagName).toBe('BUTTON')
    expect(nameOf(main)).toBe('Your week')
    expect(requiredTestValue(main).getAttribute('aria-describedby')).toBeTruthy()
    const x = requiredTestValue(card).querySelector<HTMLElement>('[aria-label="Put it away"]')
    expect(requiredTestValue(main).contains(x)).toBe(false)
    expect(nestedInteractive(host)).toEqual([])
  })
  it('a tap on the × only puts it away; a tap on the card only opens the sheet', () => {
    const host = render(<RecapHomeCard S={useStore.getState().S} />)
    void interact(() => $(host, '[aria-label="Put it away"]').click())
    expect(useStore.getState().S.recapSeen).toBe('w:2026-10-19')
    expect(sheets()).toBe(0)
    useStore.setState((s) => ({ S: { ...s.S, recapSeen: null } }))
    const again = render(<RecapHomeCard S={useStore.getState().S} />)
    void interact(() => $(again, '.recap-card .tap-main').click())
    expect(sheets()).toBe(1)
    expect(useStore.getState().S.recapSeen).toBe(null)
  })
})

describe('Home: the streak card and check-in', () => {
  const mount = (patch: Partial<ProfileState> = {}) => {
    useStore.setState((s) => ({
      S: { ...s.S, routines: [], workouts: [bench(todayISO())], homeMuscleSets: true, ...patch },
    }))
    // Home is Solid (C1): drawn as a Solid view, navigating through lib/nav.ts.
    setNav(navSpy)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    interact(() => root.render(() => createComponent(Home, {})))
    return host
  }
  it('the weekly-sets line opens Stats → Lifts and not the calendar; the card opens the calendar', () => {
    const host = mount()
    const card = host.querySelector<HTMLElement>('.streak-card')
    expect(requiredTestValue(card).getAttribute('role')).toBeNull()
    void interact(() => $(requiredTestValue(card), '.wsets-home').click())
    expect(navSpy).toHaveBeenCalledWith('/stats?section=lifts')
    expect(calendarSheet).not.toHaveBeenCalled()
    void interact(() => $(requiredTestValue(card), '.tap-main').click())
    expect(calendarSheet).toHaveBeenCalledTimes(1)
  })
  it('nothing on Home is a control inside a control', () => {
    expect(nestedInteractive(mount())).toEqual([])
  })
})

describe('exercise rows with a trailing button', () => {
  it('Library: Add to my plan does not open the exercise, the name does', () => {
    const host = render(() => createComponent(Library, {}))
    const row = [...host.querySelectorAll<HTMLElement>('.list .item.tap-host')][0]
    expect(row.getAttribute('role')).toBeNull()
    // Forty rows, forty plus buttons: each says which exercise it adds (P4), the tooltip stays short.
    const adds = [...host.querySelectorAll<HTMLElement>('.lib-add')]
    expect(adds.length).toBeGreaterThan(5)
    expect(new Set(adds.map((b) => b.getAttribute('aria-label'))).size).toBe(adds.length)
    expect(adds[0].getAttribute('aria-label')).toBe(
      `Add “${$(row, '.tt').textContent.replace(/\b\w/g, (c) => c.toUpperCase())}” to my plan`,
    )
    expect(adds[0].title).toBe('Add to my plan')
    void interact(() => $(row, '.lib-add').click())
    const afterAdd = useUI.getState().sheets.slice()
    expect(afterAdd.length).toBeLessThanOrEqual(1)
    if (afterAdd.length) expect(renderTop().querySelector<HTMLElement>('.exdetail-name')).toBeNull()
    useUI.setState({ sheets: [] })
    void interact(() => $(row, '.tap-main').click())
    expect(sheets()).toBe(1)
    expect(renderTop().querySelector<HTMLElement>('.exdetail-name')).not.toBeNull()
    expect(nestedInteractive(host)).toEqual([])
  })
  it('the add-exercise picker: the quick add commits, the name opens the config, never both', () => {
    const onPick = vi.fn()
    exercisePicker(onPick)
    const host = renderTop()
    const row = host.querySelector<HTMLElement>('.list .item.tap-host')
    void interact(() => $(requiredTestValue(row), '.iconbtn.chev').click())
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onPick.mock.calls[0][1]).toBe(true)
    void interact(() => $(requiredTestValue(row), '.tap-main').click())
    expect(onPick).toHaveBeenCalledTimes(2)
    expect(onPick.mock.calls[1][1]).toBeUndefined()
    expect(nestedInteractive(host)).toEqual([])
  })
  it('the muscle explorer: Plan plans, the name opens the details', () => {
    const onPlan = vi.fn(),
      onDetail = vi.fn()
    const host = render(<MuscleExplorer onPlan={onPlan} onDetail={onDetail} initial="chest" />)
    const row = host.querySelector<HTMLElement>('.list .item.tap-host')
    interact(() => requiredTestValue([...requiredTestValue(row).querySelectorAll('button')].find((b) => b.textContent.trim() === 'Plan')).click())
    expect(onPlan).toHaveBeenCalledTimes(1)
    expect(onDetail).not.toHaveBeenCalled()
    void interact(() => $(requiredTestValue(row), '.tap-main').click())
    expect(onDetail).toHaveBeenCalledTimes(1)
    expect(onPlan).toHaveBeenCalledTimes(1)
    expect(nestedInteractive(host)).toEqual([])
  })
  it('the muscle explorer (Solid): Plan plans, the name opens the details', () => {
    const onPlan = vi.fn(),
      onDetail = vi.fn()
    const host = render(() => createComponent(MuscleExplorerSolid, { onPlan, onDetail, initial: 'chest' }))
    const row = host.querySelector<HTMLElement>('.list .item.tap-host')
    interact(() =>
      requiredTestValue(
        [...requiredTestValue(row).querySelectorAll('button')].find((b) => b.textContent.trim() === 'Plan'),
      ).click(),
    )
    expect(onPlan).toHaveBeenCalledTimes(1)
    expect(onDetail).not.toHaveBeenCalled()
    void interact(() => $(requiredTestValue(row), '.tap-main').click())
    expect(onDetail).toHaveBeenCalledTimes(1)
    expect(onPlan).toHaveBeenCalledTimes(1)
    expect(nestedInteractive(host)).toEqual([])
  })
  it('a past workout: the picture opens the details, the row the history', () => {
    const w = bench('2026-09-15')
    useStore.setState((s) => ({ S: { ...s.S, workouts: [w] } }))
    workoutDetailSheet(w)
    const host = renderTop()
    const row = host.querySelector<HTMLElement>('.wd-ex')
    expect(requiredTestValue(row).getAttribute('role')).toBeNull()
    void interact(() => $(requiredTestValue(row), '.wd-thumb').click())
    expect(sheets()).toBe(2)
    expect(renderTop().textContent).not.toContain('Exercise history')
    interact(() => useUI.getState().closeSheet(requiredTestValue(useUI.getState().sheets.at(-1)).id))
    void interact(() => $(requiredTestValue(row), '.tap-main').click())
    expect(sheets()).toBe(2)
    expect(renderTop().textContent).toContain('Exercise history')
    expect(nestedInteractive(host)).toEqual([])
  })
})
