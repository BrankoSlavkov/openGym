import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The trainer dashboard: the list with its flags and week dots, the detail with only what was
// shared, assigning to several at once, the gym lead's view, and nobody else getting in.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
let TrainerPage: typeof import('./Trainer.tsx').default // imported fresh per test: the page keeps the last list for 15 s, and the gym lead's is empty

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => ({
  answers: {} as Record<string, unknown> & { '/api/trainer/member'?: { workouts: { list: Record<string, unknown>[]; next: string | null }; [field: string]: unknown } },
  calls: [] as Array<string>,
  posts: [] as [string, { memberIds: string[]; ops: unknown[] }][],
  sheets: [] as import('../store/useUI.ts').SheetEntry['render'][],
  toasts: [] as string[],
  navs: [] as Array<string>,
  params: {},
  search: '',
  config: null as null | { trainers: { on: boolean; roles: { trainer: boolean; lead: boolean; }; }; },
}))
vi.mock('../lib/api.ts', () => ({
  api: (path: string, opts: { method: string; body: string }) => {
    const key = path.split('?')[0]
    mocks.calls.push(path)
    if (opts?.method === 'POST') {
      mocks.posts.push([key, JSON.parse(opts.body)])
      return Promise.resolve(mocks.answers['POST ' + key] || { ok: true })
    }
    const answer = mocks.answers[key]
    return key in mocks.answers
      ? Promise.resolve(typeof answer === 'function' ? answer(path) : answer)
      : Promise.reject(Object.assign(new Error('nope'), { data: { code: 'not-found' } }))
  },
}))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({
    user: { id: 'u_marco', name: 'Marco' },
    config: mocks.config,
    S: { lang: 'en', routines: [{ id: 'm1', name: 'Strong 5x5', ex: [{ id: '0025' }] }] },
  })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: (m: string) => mocks.toasts.push(m), openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => mocks.sheets.push(render) })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({
  useLocation: () => ({ search: mocks.search, pathname: '/trainer' }),
  useNavigate: () => (to: string) => mocks.navs.push(to),
  useParams: () => mocks.params,
  Navigate: ({ to }: Parameters<typeof import('../router/hooks.tsx').Navigate>[0]) => {
    mocks.navs.push('redirect:' + to)
    return null
  },
}))
vi.mock('../sheets.tsx', () => ({ confirmSheet: vi.fn() }))

const mounted: Root[] = []
function render(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(el))
  return host
}
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)))
const click = (el: Element) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
const byText = (host: HTMLDivElement, text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === text)
const today = new Date().toISOString().slice(0, 10)
const lv = (o = {}) => ({
  metrics: 'view',
  workouts: 'view',
  plans: 'apply',
  bodyweight: 'off',
  measurements: 'off',
  photos: 'off',
  notes: 'off',
  ...o,
})

beforeEach(async () => {
  vi.resetModules()
  TrainerPage = (await import('./Trainer.tsx')).default
  document.body.innerHTML = ''
  for (const k of ['calls', 'posts', 'sheets', 'toasts', 'navs'] as const) mocks[k].length = 0
  mocks.params = {}
  mocks.search = ''
  mocks.config = { trainers: { on: true, roles: { trainer: true, lead: false } } }
  mocks.answers = {
    '/api/trainer/members': {
      today,
      leads: [],
      requests: 0,
      members: [
        {
          grantId: 'g1',
          member: { id: 'u_lea', name: 'Lea Sommer' },
          gym: null,
          levels: lv(),
          paused: null,
          since: 1,
          exNames: [],
          summary: {
            shares: ['metrics'],
            lastWorkout: today,
            streak: 11,
            week: { done: 2, planned: 4 },
            flags: [{ kind: 'pr', n: 2 }],
          },
        },
        {
          grantId: 'g2',
          member: { id: 'u_tim', name: 'Tim Roth' },
          gym: null,
          levels: lv({ plans: 'suggest' }),
          paused: null,
          since: 1,
          exNames: [],
          summary: {
            shares: ['metrics'],
            lastWorkout: '2026-10-01',
            streak: 0,
            week: { done: 0, planned: 2 },
            flags: [{ kind: 'inactive', days: 30 }],
          },
        },
        {
          grantId: 'g3',
          member: { id: 'u_jo', name: 'Jo Keller' },
          gym: null,
          levels: lv({ plans: 'off' }),
          paused: 'left-gym',
          since: 1,
          exNames: [],
          summary: { flags: [] },
        },
      ],
    },
    '/api/trainer': {
      gyms: [],
      canInviteFree: true,
      codes: [],
      requests: [{ id: 'gr9', member: { id: 'u_mia', name: 'Mia' }, scopes: { metrics: 'view' } }],
      members: [],
    },
    '/api/trainer/member': {
      member: { id: 'u_lea', name: 'Lea Sommer' },
      today,
      levels: lv(),
      grants: [{ id: 'g1', kind: 'trainer', gym: null }],
      shared: ['metrics', 'workouts', 'plans'],
      unit: 'kg',
      customEx: [],
      metrics: {
        lastWorkout: today,
        streak: 11,
        week: { done: 2, planned: 4 },
        perWeek: 2.5,
        flags: [],
        stats: { weeks: [{ week: today, sessions: 2 }] },
      },
      workouts: {
        list: [{ id: 'w1', d: today, name: 'Push A', entries: [], prs: [], volume: 900, sets: 6, mins: 45 }],
        next: null,
      },
      plans: {
        routines: [
          {
            id: 'tr_1',
            name: 'Strong 5x5',
            ex: [{ id: '0025' }],
            _by: { kind: 'trainer', name: 'Marco' },
            origin: { kind: 'trainer' },
          },
        ],
        week: { 1: ['tr_1'] },
        dayPlan: {},
        weekStart: 1,
      },
      comments: [{ id: 'c1', workoutId: 'w1', text: 'Lovely bench', at: 1, seen: true }],
      suggestions: [],
      changes: [],
    },
  }
})
afterEach(() => {
  for (const r of mounted.splice(0)) void act(() => r.unmount())
})

describe('the trainer list', () => {
  it('lists people, who needs a nudge first, paused last, with flags and this week as dots', async () => {
    const host = render(<TrainerPage />)
    await settle()
    const names = [...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)
    expect(names).toEqual(['Tim Roth', 'Lea Sommer', 'Jo Keller'])
    expect(host.textContent).toContain('Quiet for 30 days')
    expect(host.textContent).toContain('2 new PRs')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.tr-dots')).getAttribute('aria-label')).toBe('0 of 2 this week')
    expect(host.textContent).toContain('Paused for now')
    // The connection request waits on top.
    expect(host.textContent).toContain('Mia')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Confirm'))))
    expect(mocks.posts).toContainEqual(['/api/trainer/requests/answer', { id: 'gr9', accept: true }])
  })
  it('searches and filters', async () => {
    const host = render(<TrainerPage />)
    await settle()
    await Promise.resolve(click(requiredTestValue(byText(host, 'PRs'))))
    expect([...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)).toEqual(['Lea Sommer'])
  })
  // The search field hands over its event: the list used to take the event itself as the query.
  it('finds a member by name', async () => {
    const host = render(<TrainerPage />)
    await settle()
    const field = host.querySelector<HTMLElement>('[aria-label="Search members"]')
    // oxlint-disable-next-line typescript/unbound-method -- The setter is called with its receiver below.
    const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    act(() => {
      requiredTestValue(set).call(field, 'tim')
      requiredTestValue(field).dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect([...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)).toEqual(['Tim Roth'])
  })
  it('opens a member, and assigns to several at once', async () => {
    const host = render(<TrainerPage />)
    await settle()
    await Promise.resolve(click(host.querySelectorAll<HTMLElement>('.tr-row-b')[1]))
    expect(mocks.navs).toContain('/trainer/m/u_lea')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Select'))))
    for (const b of host.querySelectorAll<HTMLElement>('.tr-row .chk')) await Promise.resolve(click(b))
    expect(requiredTestValue(host.querySelector<HTMLElement>('.tr-bulk')).textContent).toContain('3 selected')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Assign a routine'))))
    expect(mocks.sheets.length).toBe(1)
    // The sheet says per person how it will land, before anything is sent.
    const sheet = render(mocks.sheets[0](() => {}))
    expect(sheet.textContent).toContain('Added directly')
    expect(sheet.textContent).toContain('As a suggestion')
    expect(sheet.textContent).toContain('Skipped, plans not shared')
    await Promise.resolve(click(requiredTestValue(byText(sheet, 'Send to 2'))))
    expect(requiredTestValue(mocks.posts.find((p) => p[0] === '/api/trainer/assign'))[1]).toMatchObject({ routineId: 'm1' })
    expect(
      requiredTestValue(mocks.posts
        .find((p) => p[0] === '/api/trainer/assign'))[1]
        .memberIds.sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)),
    ).toEqual(['u_jo', 'u_lea', 'u_tim'])
  })
  it('nobody else: no roles, no dashboard', async () => {
    mocks.config = { trainers: { on: true, roles: { trainer: false, lead: false } } }
    render(<TrainerPage />)
    expect(mocks.navs).toContain('redirect:/home')
    expect(mocks.calls.length).toBe(0)
  })
})

describe('one member', () => {
  it('shows only the shared tabs, the comments, and who assigned what', async () => {
    mocks.params = { id: 'u_lea' }
    const host = render(<TrainerPage />)
    await settle()
    expect(mocks.calls.some((c) => c.startsWith('/api/trainer/member?id=u_lea'))).toBe(true)
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('.tr-tabs button')].map((b) => b.textContent)
    expect(tabs).toEqual(['Overview', 'Workouts', 'Plan', 'You'])
    expect(host.textContent).toContain('Not shared: Body weight, Body measurements, Progress photos, Notes.')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Workouts'))))
    expect(host.textContent).toContain('Lovely bench')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Plan'))))
    expect(host.textContent).toContain('from Marco')
    expect(host.textContent).toContain('Assign a routine')
  })
  it('corrects a workout, logs one and a check-in, each as the member allows', async () => {
    mocks.params = { id: 'u_lea' }
    const m = requiredTestValue(mocks.answers['/api/trainer/member'])
    mocks.answers['/api/trainer/member'] = {
      ...m,
      levels: lv({ workouts: 'apply', measurements: 'suggest' }),
      shared: ['metrics', 'workouts', 'plans', 'measurements'],
      measurements: { entries: [], custom: [] },
      workouts: {
        list: [
          {
            ...m.workouts.list[0],
            entries: [
              {
                id: '0025',
                sets: [
                  { w: 60, r: 5, done: true },
                  { w: 60, r: 3, done: true },
                ],
              },
            ],
            _edit: { kind: 'trainer', name: 'Marco' },
          },
        ],
        next: null,
      },
    }
    mocks.answers['POST /api/trainer/ops'] = { ok: true, applied: 1, suggested: 0 }
    const host = render(<TrainerPage />)
    await settle()
    await Promise.resolve(click(requiredTestValue(byText(host, 'Workouts'))))
    expect(host.textContent).toContain('Corrected by Marco')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Correct'))))
    const sheet = render(requiredTestValue(mocks.sheets.at(-1))(() => {}))
    expect(sheet.textContent).toContain('Correct this workout')
    const save = byText(sheet, 'Save')
    expect(requiredTestValue(save).disabled).toBe(true) // nothing changed yet
    const reps = sheet.querySelector<HTMLElement>('[aria-label="Set 2: reps"]')
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    act(() => {
      requiredTestValue(set).call(reps, '5')
      requiredTestValue(reps).dispatchEvent(new Event('input', { bubbles: true }))
    })
    await Promise.resolve(click(requiredTestValue(byText(sheet, 'Save'))))
    expect(mocks.posts.at(-1)).toEqual([
      '/api/trainer/ops',
      { memberId: 'u_lea', ops: [{ op: 'workout.edit', id: 'w1', sets: [{ e: 0, s: 1, ex: '0025', r: 5 }] }] },
    ])
    // Log a workout: the button is there at "Change directly".
    await Promise.resolve(click(requiredTestValue(byText(host, 'Log a workout'))))
    const add = render(requiredTestValue(mocks.sheets.at(-1))(() => {}))
    expect(add.textContent).toContain('For a session you ran together.')
    expect([...add.querySelectorAll<HTMLElement>('.tr-pick-i')].length).toBe(1) // her recent exercise as a quick pick
    // Measurements at "Suggest": the button says so.
    await Promise.resolve(click(requiredTestValue(byText(host, 'Body'))))
    await Promise.resolve(click(requiredTestValue(byText(host, 'Suggest a check-in'))))
    const ms = render(requiredTestValue(mocks.sheets.at(-1))(() => {}))
    const waist = ms.querySelector<HTMLElement>('[aria-label="Waist"]')
    act(() => {
      requiredTestValue(set).call(waist, '80')
      requiredTestValue(waist).dispatchEvent(new Event('input', { bubbles: true }))
    })
    await Promise.resolve(click(requiredTestValue(byText(ms, 'Send'))))
    expect(requiredTestValue(mocks.posts.at(-1))[1].ops[0]).toMatchObject({ op: 'measurement.put', values: { waist: 80 } })
  })
  it('says it plainly when the connection ended', async () => {
    mocks.params = { id: 'u_lea' }
    mocks.answers['/api/trainer/member'] = undefined
    delete mocks.answers['/api/trainer/member']
    const host = render(<TrainerPage />)
    await settle()
    expect(host.querySelector<HTMLElement>('[role=alert]')).toBeTruthy()
  })
})

describe('the gym lead', () => {
  it('sees the gym: its trainers, its members, who shares with them', async () => {
    mocks.config = { trainers: { on: true, roles: { trainer: false, lead: true } } }
    mocks.answers['/api/trainer/members'] = { today, members: [], leads: [{ id: 'g_1', name: 'FitBox' }] }
    mocks.answers['/api/gym'] = {
      gym: { id: 'g_1', name: 'FitBox', leads: ['Anna'] },
      today,
      codes: [],
      leadMode: 'row',
      trainers: [{ id: 'u_marco', name: 'Marco', members: 1 }],
      members: [
        {
          member: { id: 'u_lea', name: 'Lea' },
          trainers: [{ id: 'u_marco', name: 'Marco' }],
          sharesWithLead: true,
          levels: lv(),
          summary: { lastWorkout: today, streak: 2, flags: [] },
        },
        {
          member: { id: 'u_ruth', name: 'Ruth' },
          trainers: [],
          sharesWithLead: false,
          levels: {},
          summary: { flags: [] },
        },
      ],
    }
    const host = render(<TrainerPage />)
    await settle()
    await settle()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h1')).textContent).toBe('FitBox')
    expect(host.textContent).toContain('Shares nothing with you')
    await Promise.resolve(click(requiredTestValue(byText(host, 'No trainer'))))
    expect([...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)).toEqual(['Ruth'])
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('.tr-row-b')).disabled).toBe(true)
  })
})
