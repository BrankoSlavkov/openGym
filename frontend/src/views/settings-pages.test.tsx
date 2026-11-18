// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// @vitest-environment happy-dom
// Settings v1.3.11: the root, the pages, the search and the rest wheels. Every row the search
// knows has to be a row on its page, and every page and row title has a word in each pack.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PAGES, PAGE_IDS, ROOT_GROUPS, SEARCH } from './settings-pages.ts'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = {
    S: null,
    user: null,
    sync: null,
    config: null,
    push: false,
    sheets: [],
    navs: [],
    toast: null,
  }
  state.snapshot = () => ({
    S: state.S,
    user: state.user,
    sync: state.sync,
    config: state.config,
    update: (mut) => {
      const next = structuredClone(state.S)
      mut(next)
      state.S = next
    },
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    setUnit: vi.fn(),
    resetEverything: vi.fn(),
    resetDemo: vi.fn(),
    importBackup: vi.fn(),
    importConflict: vi.fn(),
  })
  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: mocks.toast,
    openSheet: (render) => {
      mocks.sheets.push(render)
      return { close: vi.fn() }
    },
  })
  const useUI = (selector) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({
  useNavigate:
    () =>
    (...a) =>
      mocks.navs.push(a),
  useLocation: () => ({ pathname: '/settings', search: '' }),
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn((path) => Promise.resolve(path === '/api/account/passkeys' ? { passkeys: [] } : {})),
  webauthnOK: () => false,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
}))
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => mocks.push,
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: vi.fn(),
  syncPushSubscription: vi.fn(() => Promise.resolve(mocks.pushOn)),
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => true }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  importFromApp: vi.fn(),
  importFromHevy: vi.fn(),
  equipmentProfileSheet: vi.fn(),
  plateInventorySheet: vi.fn(),
  menuSheet: vi.fn(),
}))

import Settings from './Settings.tsx'
import { FLOWS } from '../lib/tour.ts'
import { bindUI } from '../components/ui.tsx'
import { useUI } from '../store/useUI.ts'

globalThis.__APP_VERSION__ ??= 'test'

let host, root
beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: true,
    vibrate: true,
    effort: 'none',
    gifSize: 'full',
    lang: 'en',
    workouts: [],
    routines: [],
    exWeights: {},
    equipProfiles: [{ id: 'p1', name: 'Home', equipment: [] }],
    activeEquipId: 'p1',
    reminder: { on: false, time: '17:30' },
  }
  mocks.user = null
  mocks.sync = null
  mocks.config = null
  mocks.push = false
  mocks.pushOn = false
  mocks.toast = vi.fn()
  mocks.sheets = []
  mocks.navs = []
  Object.defineProperty(navigator, 'vibrate', { value: () => true, configurable: true, writable: true })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  delete navigator.vibrate
})

const mount = (page = null, find = null, via = null) =>
  act(() => root.render(<Settings page={page} find={find} via={via} />))
const rowTitled = (title) =>
  [...host.querySelectorAll('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)
const titles = () => [...host.querySelectorAll('.lrow .lrow-t')].map((e) => e.textContent)
// A page that reads something first (the passkeys from the server, the gyms from the phone) until
// it has: on a busy machine one tick is not always enough.
const settle = async () => {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
  for (let i = 0; i < 50 && titles().includes('Checking…'); i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })
}

// This test's guest in a browser, as the page itself sees it.

describe('the search query', () => {
  const type = (v) =>
    act(() => {
      const input = host.querySelector('.sp-search input')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  afterEach(() => window.history.replaceState(null, ''))
  it('comes back with Back to the same entry, and is gone when Settings is opened afresh', () => {
    window.history.replaceState({ key: 'root1', idx: 1 }, '')
    void mount()
    type('vib')
    void act(() => root.render(null))
    void mount() // Back from the hit: same entry
    expect(host.querySelector('.sp-search input').value).toBe('vib')
    expect(titles()).toContain('Vibrate')
    void act(() => root.render(null))
    window.history.replaceState({ key: 'root2', idx: 3 }, '') // the gear, a tab, Android Back then the gear
    void mount()
    expect(host.querySelector('.sp-search input').value).toBe('')
    expect(titles()).toContain('Timer alerts')
  })
})

describe('the pages', () => {
  it('every old row has a home: the Workout page holds the warm-ups, rest, logging and the before/during rows', () => {
    void mount('workout')
    expect([...host.querySelectorAll('.sect-t')].map((e) => e.textContent)).toEqual([
      'Warm-ups',
      'Rest',
      'Logging',
      'Before and during',
    ])
    expect(titles()).toEqual([
      'Automatic warm-ups',
      'Rest timer',
      'Rest between warm-ups',
      'Rest before the next exercise',
      'Rest-pause rest',
      'Effort per set',
      'Shown under each exercise',
      'Compare sets with last time',
      'Record trophies',
      'Cheer on a record',
      'How close to a record',
      'New exercises start with',
      'Layout',
      'Collapse completed exercises',
      'Skip completed exercises',
      'Next exercise when the rest ends',
      'Start button',
      'Preview before starting',
      'Weigh in before workouts',
      'Daily check-in',
      'Keep screen awake',
      'Exercise animations',
      'Fine-tuning',
    ])
    // QA 10-05: the "screen stays on" line is the awake row's own subtitle, not a section footer
    // that read as if it explained the animations above it.
    expect(rowTitled('Keep screen awake').querySelector('.lrow-s').textContent).toMatch(/^The screen stays on/)
    expect(rowTitled('Exercise animations').querySelector('.lrow-s')).toBeNull()
    expect([...host.querySelectorAll('.sect-f')].some((f) => /screen stays on/.test(f.textContent))).toBe(false)
    void mount('advanced')
    expect(titles()).toEqual([
      'Default progression',
      'Deload weeks',
      'Suggest a deload when I need one',
      'Planned sessions start from',
      'Last time means',
      'Keep timing after target',
      'Timed holds start by themselves',
      'Weight and reps buttons',
      'Drop and burst shortcuts on every set',
      'Swipe actions',
      'Exercise chips at the top',
      'Muscle map at the top',
      'Superset buttons in the exercise header',
      'Move, swap and remove buttons below the exercise',
    ])
  })

  it('Default progression shows linear on an older profile and writes S.progDefault', () => {
    bindUI(useUI) // SelectRow opens its sheet through the bound store (the mock above)
    void mount('advanced')
    expect(rowTitled('Default progression').querySelector('.lrow-v').textContent).toBe('Linear progression')
    void act(() => rowTitled('Default progression').click())
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = createRoot(h)
    act(() => r.render(mocks.sheets.at(-1)(vi.fn())))
    const off = [...h.querySelectorAll('button, [role="button"], .lrow')].find((e) =>
      e.textContent.startsWith('No automatic progression'),
    )
    void act(() => off.click())
    expect(mocks.S.progDefault).toBe('off')
    act(() => r.unmount())
    h.remove()
  })

  it("Collapse completed exercises is saved for every session and drops a running session's own choice", () => {
    void mount('workout')
    mocks.S.active = { collapseCompleted: false, entries: [] }
    const sw = rowTitled('Collapse completed exercises').querySelector('[role="switch"]')
    expect(sw.getAttribute('aria-checked')).toBe('false')
    void act(() => sw.click())
    expect(mocks.S.collapseCompleted).toBe(true)
    expect('collapseCompleted' in mocks.S.active).toBe(false)
  })

  it('the Fine-tuning switches write S.wc as the old Workout controls sheet did', () => {
    void mount('advanced')
    void act(() => rowTitled('Superset buttons in the exercise header').querySelector('[role="switch"]').click())
    expect(mocks.S.wc.pairButtons).toBe(true)
    // the chip row at the top of a workout (#323) is on by default; its switch turns it off
    const chips = rowTitled('Exercise chips at the top').querySelector('[role="switch"]')
    expect(chips.getAttribute('aria-checked')).toBe('true')
    void act(() => chips.click())
    expect(mocks.S.wc.exerciseChips).toBe(false)
    // the header's muscle map (#670) is on by default too
    const map = rowTitled('Muscle map at the top').querySelector('[role="switch"]')
    expect(map.getAttribute('aria-checked')).toBe('true')
    void act(() => map.click())
    expect(mocks.S.wc.muscleMap).toBe(false)
  })

  it('a sub-page names where back goes; Fine-tuning goes back to Workout', () => {
    void mount('alerts')
    expect(host.querySelector('.sp-back').textContent).toBe('Settings')
    expect(host.querySelector('.sp-back').hasAttribute('aria-label')).toBe(false) // its name is the word it shows
    expect(host.querySelector('.sp-title').textContent).toBe('Timer alerts')
    void mount('advanced')
    expect(host.querySelector('.sp-back').textContent).toBe('Workout')
    void act(() => host.querySelector('.sp-back').click())
    expect(mocks.navs.at(-1)).toEqual(['/settings/workout', { replace: true }])
  })

  it('a search hit flashes its row', () => {
    void mount('alerts', 'Flash the screen')
    expect(rowTitled('Flash the screen').classList.contains('sp-flash')).toBe(true)
  })
})

// The tour and the tutorials point at rows by their data-tour anchor (#1105). A row that moves
// without its anchor makes an optional stop vanish in silence, so every Settings stop is checked.
describe('the tour on Settings', () => {
  // Stops a test cannot show: sp-back is the page header, drawn outside Settings; data-health needs
  // the phone's health store (Settings.health.test.tsx checks it).
  const ELSEWHERE = new Set(['sp-back', 'data-health'])
  it('every Settings stop of every flow finds its anchor', async () => {
    mocks.user = { id: 'u1', name: 'Dana' }
    mocks.sync = { status: 'ok', server: 'https://gym.example' }
    mocks.S.autoBackup = true
    const lost = []
    for (const [flow, steps] of Object.entries(FLOWS))
      for (const s of steps) {
        if (typeof s.route !== 'string' || !s.route.startsWith('/settings') || !s.anchor || ELSEWHERE.has(s.anchor))
          continue
        void mount(s.route.split('/')[2] || null)
        await settle()
        if (!host.querySelector(`[data-tour="${s.anchor}"]`)) lost.push(`${flow}/${s.id}: ${s.anchor}`)
      }
    expect(lost).toEqual([])
  })
})

describe('the rest wheels', () => {
  const doneIn = (sheet) => {
    const close = vi.fn()
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = createRoot(h)
    act(() => r.render(sheet(close)))
    return { h, r, close }
  }
  it('Rest timer opens the wheel and stores any value as seconds in restSec', () => {
    void mount('workout')
    expect(rowTitled('Rest timer').querySelector('.lrow-v').textContent).toBe('1:30')
    void act(() => rowTitled('Rest timer').click())
    const { h, r } = doneIn(mocks.sheets.at(-1))
    expect(h.querySelector('h3').textContent).toBe('Rest timer')
    const [min, sec] = h.querySelectorAll('[role="spinbutton"]')
    expect(min.getAttribute('aria-valuemax')).toBe('15')
    act(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }))
    })
    act(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    })
    act(() => {
      ;[...h.querySelectorAll('button')].find((b) => b.textContent === 'Done').click()
    })
    expect(mocks.S.restSec).toBe(101)
    act(() => r.unmount())
    h.remove()
    void mount('workout')
    expect(rowTitled('Rest timer').querySelector('.lrow-v').textContent).toBe('1:41')
  })

  it('0:00 is the timer off', () => {
    mocks.S.restSec = 0
    void mount('workout')
    expect(rowTitled('Rest timer').querySelector('.lrow-v').textContent).toBe('Off')
  })

  it('Rest-pause rest uses the wheel too, 5 s to 5 minutes', () => {
    void mount('workout')
    void act(() => rowTitled('Rest-pause rest').click())
    const { h, r } = doneIn(mocks.sheets.at(-1))
    const [min, sec] = h.querySelectorAll('[role="spinbutton"]')
    expect(min.getAttribute('aria-valuemax')).toBe('5')
    act(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    })
    act(() => {
      ;[...h.querySelectorAll('button')].find((b) => b.textContent === 'Done').click()
    })
    expect(mocks.S.restPauseSec).toBe(5)
    act(() => r.unmount())
    h.remove()
  })
})

describe('root groups', () => {
  it('the root groups only name real pages', () => {
    for (const g of ROOT_GROUPS) for (const id of g.ids) expect(PAGES[id], id).toBeTruthy()
  })
})

// Equipment per gym (#808): the active gym at the top, its switcher swaps the lists below.
describe('the equipment page with two gyms', () => {
  it('shows the active gym first and switching it loads that gym’s plates, with a toast', () => {
    bindUI(useUI)
    const homePlates = { kg: { 20: 1, _ts: 5 } }
    mocks.S = {
      ...mocks.S,
      invGym: 'p1',
      plates: homePlates,
      equipProfiles: [
        { id: 'p1', name: 'Home', equipment: [], plates: homePlates, dumbbells: {}, barDefaults: {}, stackWeights: {} },
        {
          id: 'p2',
          name: 'Big gym',
          equipment: [],
          plates: { kg: { 25: 3, _ts: 6 } },
          dumbbells: {},
          barDefaults: {},
          stackWeights: {},
        },
      ],
    }
    void mount('equipment')
    expect(titles().slice(0, 2)).toEqual(['Active gym', 'Plates'])
    expect(rowTitled('Active gym').querySelector('.lrow-v').textContent).toBe('Home')
    expect([...host.querySelectorAll('.sect-h, h2, .sect-t')].map((e) => e.textContent)).toContain('Equipment at Home')
    void act(() => rowTitled('Active gym').click())
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = createRoot(h)
    act(() => r.render(mocks.sheets.at(-1)(vi.fn())))
    const big = [...h.querySelectorAll('button, [role="button"], .lrow')].find((e) =>
      e.textContent.startsWith('Big gym'),
    )
    void act(() => big.click())
    expect(mocks.S.activeEquipId).toBe('p2')
    expect(mocks.S.plates.kg[25]).toBe(3)
    expect(mocks.S.equipProfiles[0].plates).toEqual(homePlates)
    expect(mocks.toast).toHaveBeenCalledWith('Using Big gym equipment')
    act(() => r.unmount())
    h.remove()
  })
})
