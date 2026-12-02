// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Settings v1.3.11: the root, the pages, the search and the rest wheels. Every row the search
// knows has to be a row on its page, and every page and row title has a word in each pack.
import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { PAGES, ROOT_GROUPS } from './settings-pages.ts'

const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    user: null as null | { id: string; name: string },
    sync: null as null | { status: string; server: string },
    config: null,
    push: false,
    pushOn: false,
    sheets: [] as Pick<import('../store/useUI.ts').SheetEntry, 'render' | 'view'>[],
    navs: [] as unknown[][],
    toast: null as null | import('vite-plus/test').Mock<(...args: unknown[]) => unknown>,

    snapshot: () => ({
      S: state.S,
      user: state.user,
      sync: state.sync,
      config: state.config,
      update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
        const next = structuredClone(state.S)
        mut(requiredTestValue(next))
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
    }),
  }

  return state
})
vi.mock('../store/useStore.ts', async () => {
  const { createSignal } = await import('solid-js')
  const [revision, bump] = createSignal(0)
  const snapshot = () => {
    const state = mocks.snapshot()
    return {
      ...state,
      update: (mut: Parameters<typeof state.update>[0]) => {
        state.update(mut)
        bump((v) => v + 1)
      },
    }
  }
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) =>
    selector ? selector(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = snapshot
  const store = Object.assign(useStore, {
    subscribe: vi.fn(() => () => {}),
    select:
      <T,>(select: (state: ReturnType<typeof snapshot>) => T) =>
      () => {
        revision()
        return select(snapshot())
      },
  })
  return { useStore: store, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({
    toast: mocks.toast,
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render'], opts?: Partial<import('../store/useUI.ts').SheetEntry>) => {
      mocks.sheets.push({ render, view: opts?.view })
      return { close: vi.fn() }
    },
  })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({
  useNavigate:
    () =>
    (...a: unknown[]) =>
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
  equipmentProfileSheet: vi.fn(),
  plateInventorySheet: vi.fn(),
  menuSheet: vi.fn(),
}))

import Settings from './Settings.tsx'
import { FLOWS } from '../lib/tour.ts'
import { bindUI } from '../components/ui.tsx'
import { useUI } from '../store/useUI.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

Reflect.set(globalThis, '__APP_VERSION__', 'test')

// Preload the lazy Solid pages used by this integration test; mount still goes through React Settings.
beforeAll(async () => {
  await Promise.all([
    import('./settings/AlertsPage.solid.tsx'),
    import('./settings/DataPage.solid.tsx'),
    import('./settings/RestSection.solid.tsx'),
  ])
})

let host: HTMLElementTagNameMap['div'], root: TestRoot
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
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  Reflect.deleteProperty(navigator, 'vibrate')
})

const mount = (page: Parameters<typeof Settings>[0]['page'] = null, find: string | null = null, via: string | null = null) =>
  interact(() => root.render(<Settings page={page} find={find} via={via} />))
const mountPage = async (page: 'workout' | 'advanced' | 'equipment', find?: string) => {
  await interactAsync(async () => mount(page, find))
  const ready = { workout: 'Rest timer', advanced: 'Default progression', equipment: 'Plates' }[page]
  await vi.waitFor(() => expect(rowTitled(ready)).toBeTruthy())
}
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )
const titles = () => [...host.querySelectorAll<HTMLElement>('.lrow .lrow-t')].map((e) => e.textContent)
// A page that reads something first (the passkeys from the server, the gyms from the phone) until
// it has: on a busy machine one tick is not always enough.
const settle = async () => {
  await interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
  for (let i = 0; i < 50 && titles().includes('Checking…'); i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })
}

// This test's guest in a browser, as the page itself sees it.

describe('the search query', () => {
  const type = (v: string) =>
    interact(() => {
      typeInto(host.querySelector('.sp-search input'), v)
    })
  afterEach(() => window.history.replaceState(null, ''))
  it('comes back with Back to the same entry, and is gone when Settings is opened afresh', () => {
    window.history.replaceState({ key: 'root1', idx: 1 }, '')
    mount()
    type('vib')
    interact(() => root.render(null))
    mount() // Back from the hit: same entry
    expect(requiredTestValue(host.querySelector<HTMLInputElement>('.sp-search input')).value).toBe('vib')
    expect(titles()).toContain('Vibrate')
    interact(() => root.render(null))
    window.history.replaceState({ key: 'root2', idx: 3 }, '') // the gear, a tab, Android Back then the gear
    mount()
    expect(requiredTestValue(host.querySelector<HTMLInputElement>('.sp-search input')).value).toBe('')
    expect(titles()).toContain('Timer alerts')
  })
})

describe('the pages', () => {
  it('every old row has a home: the Workout page holds the warm-ups, rest, logging and the before/during rows', async () => {
    await mountPage('workout')
    expect([...host.querySelectorAll<HTMLElement>('.sect-t')].map((e) => e.textContent)).toEqual([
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
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Keep screen awake')).querySelector<HTMLElement>('.lrow-s'))
        .textContent,
    ).toMatch(/^The screen stays on/)
    expect(requiredTestValue(rowTitled('Exercise animations')).querySelector<HTMLElement>('.lrow-s')).toBeNull()
    expect([...host.querySelectorAll<HTMLElement>('.sect-f')].some((f) => /screen stays on/.test(f.textContent))).toBe(false)
    await mountPage('advanced')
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

  it('Default progression shows linear on an older profile and writes S.progDefault', async () => {
    await mountPage('advanced')
    expect(requiredTestValue(requiredTestValue(rowTitled('Default progression')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Linear progression')
    void interact(() => requiredTestValue(rowTitled('Default progression')).click())
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = mountRoot(h)
    interact(() => r.render(() => requiredTestValue(requiredTestValue(mocks.sheets.at(-1)).view)(vi.fn())))
    const off = [...h.querySelectorAll<HTMLElement>('button, [role="button"], .lrow')].find((e) =>
      e.textContent.startsWith('No automatic progression'),
    )
    interact(() => requiredTestValue(off).click())
    expect(requiredTestValue(mocks.S).progDefault).toBe('off')
    interact(() => r.unmount())
    h.remove()
  })

  it("Collapse completed exercises is saved for every session and drops a running session's own choice", async () => {
    await mountPage('workout')
    requiredTestValue(mocks.S).active = { collapseCompleted: false, entries: [] }
    const sw = requiredTestValue(rowTitled('Collapse completed exercises')).querySelector<HTMLElement>(
      '[role="switch"]',
    )
    expect(requiredTestValue(sw).getAttribute('aria-checked')).toBe('false')
    interact(() => requiredTestValue(sw).click())
    expect(requiredTestValue(mocks.S).collapseCompleted).toBe(true)
    expect('collapseCompleted' in requiredTestValue(requiredTestValue(mocks.S).active)).toBe(false)
  })

  it('the Fine-tuning switches write S.wc as the old Workout controls sheet did', async () => {
    await mountPage('advanced')
    void interact(() => requiredTestValue(requiredTestValue(rowTitled('Superset buttons in the exercise header')).querySelector<HTMLElement>('[role="switch"]')).click())
    expect(requiredTestValue(requiredTestValue(mocks.S).wc).pairButtons).toBe(true)
    // the chip row at the top of a workout (#323) is on by default; its switch turns it off
    const chips = requiredTestValue(rowTitled('Exercise chips at the top')).querySelector<HTMLElement>(
      '[role="switch"]',
    )
    expect(requiredTestValue(chips).getAttribute('aria-checked')).toBe('true')
    interact(() => requiredTestValue(chips).click())
    expect(requiredTestValue(requiredTestValue(mocks.S).wc).exerciseChips).toBe(false)
    // the header's muscle map (#670) is on by default too
    const map = requiredTestValue(rowTitled('Muscle map at the top')).querySelector<HTMLElement>('[role="switch"]')
    expect(requiredTestValue(map).getAttribute('aria-checked')).toBe('true')
    interact(() => requiredTestValue(map).click())
    expect(requiredTestValue(requiredTestValue(mocks.S).wc).muscleMap).toBe(false)
  })

  it('a sub-page names where back goes; Fine-tuning goes back to Workout', async () => {
    void mount('alerts')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.sp-back')).textContent).toBe('Settings')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.sp-back')).hasAttribute('aria-label')).toBe(false) // its name is the word it shows
    expect(requiredTestValue(host.querySelector<HTMLElement>('.sp-title')).textContent).toBe('Timer alerts')
    await mountPage('advanced')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.sp-back')).textContent).toBe('Workout')
    interact(() => requiredTestValue(host.querySelector<HTMLElement>('.sp-back')).click())
    expect(mocks.navs.at(-1)).toEqual(['/settings/workout', { replace: true }])
  })

  it('a search hit flashes its row in a lazy Solid page', async () => {
    await mountPage('advanced', 'Deload weeks')
    await vi.waitFor(() => expect(rowTitled('Deload weeks')?.classList.contains('sp-flash')).toBe(true))
  })

  it('a search hit flashes its row', async () => {
    await interactAsync(() => mount('alerts', 'Flash the screen'))
    await vi.waitFor(() => expect(rowTitled('Flash the screen')?.classList.contains('sp-flash')).toBe(true))
  })
})

// The tour and the tutorials point at rows by their data-tour anchor (#1105). A row that moves
// without its anchor makes an optional stop vanish in silence, so every Settings stop is checked.
describe('the tour on Settings', () => {
  // Stops a test cannot show: sp-back is the page header, drawn outside Settings.
  const ELSEWHERE = new Set(['sp-back'])
  it('every Settings stop of every flow finds its anchor', async () => {
    mocks.user = { id: 'u1', name: 'Dana' }
    mocks.sync = { status: 'ok', server: 'https://gym.example' }
    requiredTestValue(mocks.S).autoBackup = true
    const lost: Array<string> = []
    for (const [flow, steps] of Object.entries(FLOWS))
      for (const s of steps) {
        if (typeof s.route !== 'string' || !s.route.startsWith('/settings') || !s.anchor || ELSEWHERE.has(s.anchor))
          continue
        mount((s.route.split('/')[2] as React.ComponentProps<typeof Settings>['page']) || null)
        await settle()
        const selector = `[data-tour="${s.anchor}"]`
        if (s.route === '/settings/data') {
          await vi.waitFor(() => expect(host.querySelector(selector), host.textContent).toBeTruthy())
        } else if (!host.querySelector(selector)) {
          lost.push(`${flow}/${s.id}: ${s.anchor}`)
        }
      }
    expect(lost).toEqual([])
  })
})

describe('the rest wheels', () => {
  const doneIn = (sheet: Pick<import('../store/useUI.ts').SheetEntry, 'view'>) => {
    const close = vi.fn()
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = mountRoot(h)
    interact(() => r.render(() => requiredTestValue(sheet.view)(close)))
    return { h, r, close }
  }
  it('Rest timer opens the wheel and stores any value as seconds in restSec', async () => {
    await mountPage('workout')
    expect(requiredTestValue(requiredTestValue(rowTitled('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('1:30')
    void interact(() => requiredTestValue(rowTitled('Rest timer')).click())
    const { h, r } = doneIn(requiredTestValue(mocks.sheets.at(-1)))
    expect(requiredTestValue(h.querySelector<HTMLElement>('h3')).textContent).toBe('Rest timer')
    const [min, sec] = h.querySelectorAll<HTMLElement>('[role="spinbutton"]')
    expect(min.getAttribute('aria-valuemax')).toBe('15')
    interact(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }))
    })
    interact(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    })
    interact(() => {
      ;requiredTestValue([...h.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done')).click()
    })
    expect(requiredTestValue(mocks.S).restSec).toBe(101)
    interact(() => r.unmount())
    h.remove()
    interact(() => root.render(null))
    await mountPage('workout')
    expect(requiredTestValue(requiredTestValue(rowTitled('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('1:41')
  })

  it('0:00 is the timer off', async () => {
    requiredTestValue(mocks.S).restSec = 0
    await mountPage('workout')
    expect(requiredTestValue(requiredTestValue(rowTitled('Rest timer')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Off')
  })

  it('Rest-pause rest uses the wheel too, 5 s to 5 minutes', async () => {
    await mountPage('workout')
    void interact(() => requiredTestValue(rowTitled('Rest-pause rest')).click())
    const { h, r } = doneIn(requiredTestValue(mocks.sheets.at(-1)))
    const [min, sec] = h.querySelectorAll<HTMLElement>('[role="spinbutton"]')
    expect(min.getAttribute('aria-valuemax')).toBe('5')
    interact(() => {
      sec.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
    })
    interact(() => {
      ;requiredTestValue([...h.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done')).click()
    })
    expect(requiredTestValue(mocks.S).restPauseSec).toBe(5)
    interact(() => r.unmount())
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
  it('shows the active gym first and switching it loads that gym’s plates, with a toast', async () => {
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
    await mountPage('equipment')
    expect(titles().slice(0, 2)).toEqual(['Active gym', 'Plates'])
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Active gym')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Home')
    expect([...host.querySelectorAll<HTMLElement>('.sect-h, h2, .sect-t')].map((e) => e.textContent)).toContain(
      'Equipment at Home',
    )
    interact(() => requiredTestValue(rowTitled('Active gym')).click())
    const h = document.createElement('div')
    document.body.appendChild(h)
    const r = mountRoot(h)
    interact(() => r.render(() => requiredTestValue(requiredTestValue(mocks.sheets.at(-1)).view)(vi.fn())))
    const big = [...h.querySelectorAll<HTMLElement>('button, [role="button"], .lrow')].find((e) =>
      e.textContent.startsWith('Big gym'),
    )
    interact(() => requiredTestValue(big).click())
    expect(requiredTestValue(mocks.S).activeEquipId).toBe('p2')
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).plates).kg)[25]).toBe(3)
    expect(requiredTestValue(requiredTestValue(mocks.S).equipProfiles)[0].plates).toEqual(homePlates)
    expect(mocks.toast).toHaveBeenCalledWith('Using Big gym equipment')
    interact(() => r.unmount())
    h.remove()
  })
})

describe('Settings — optional timed-set overtime', () => {
  it('offers the opt-in in Fine-tuning and writes the preference', () => {
    mount('advanced')
    const row = rowTitled('Keep timing after target')
    expect(row).toBeTruthy()
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.lrow-s')).textContent).toBe(
      'Timed sets continue up to 15 extra minutes. Tap Done to log the actual duration.',
    )
    const sw = requiredTestValue(row).querySelector<HTMLElement>('[role="switch"]')
    expect(requiredTestValue(sw).getAttribute('aria-label')).toBe('Keep timing after target')
    interact(() => {
      requiredTestValue(sw).click()
    })
    expect(requiredTestValue(mocks.S).timedSetOvertime).toBe(true)
  })
})
