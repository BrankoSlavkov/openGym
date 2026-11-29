/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { mountTopSheet, typeInto } from '../components/sheets/top-sheet.test-util.ts'
import { useUI } from '../store/useUI.ts'
import { requiredTestValue } from '../test-required.ts'
// The trainer dashboard: the list with its flags and week dots, the detail with only what was
// shared, assigning to several at once, the gym lead's view, and nobody else getting in.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'
import { today, lv, trainerAnswers } from './trainer/trainer.test-util.ts'
import TrainerPage from './Trainer.solid.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import type { GetConfig200 } from '../generated/models/index.ts'

const mocks = vi.hoisted(() => ({
  answers: {} as Record<string, unknown> & {
    '/api/trainer/member'?: {
      workouts: { list: Record<string, unknown>[]; next: string | null }
      [field: string]: unknown
    }
  },
  calls: [] as Array<string>,
  posts: [] as [string, { memberIds: string[]; ops: unknown[] }][],

  navs: [] as Array<string>,
  params: {} as Record<string, string>,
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

vi.mock('../lib/nav.ts', () => ({
  nav: (to: string, opts?: { replace: boolean }) => mocks.navs.push(opts?.replace ? 'redirect:' + to : to),
}))
const mounted: TestRoot[] = []
function render(el: SolidView) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
const settle = () => interact(() => new Promise((r) => setTimeout(r, 0)))
const click = (el: Element) =>
  interact(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
const byText = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === text)

let session = 0

function setRoles(trainer: boolean, lead: boolean) {
  const config: GetConfig200 = { trainers: { on: true, leadAccess: 'invite', roles: { trainer, lead } } }
  useStore.setState({ config })
}

beforeEach(() => {
  useStore.setState({
    user: { id: `u_marco_${++session}`, name: 'Marco' },
    S: { ...structuredClone(DEF), routines: [{ id: 'm1', name: 'Strong 5x5', ex: [{ id: '0025' }] }] },
  })
  useUI.getState().closeAll()
  document.body.innerHTML = ''
  for (const k of ['calls', 'posts', 'navs'] as const) mocks[k].length = 0
  mocks.params = {}
  setAppLocationStore(createMemoryLocationStore(['/trainer']))
  setRoles(true, false)
  mocks.answers = trainerAnswers()
})
afterEach(() => {
  for (const r of mounted.splice(0)) interact(() => r.unmount())
  useUI.getState().closeAll()
})

describe('the trainer list', () => {
  it('lists people, who needs a nudge first, paused last, with flags and this week as dots', async () => {
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    const names = [...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)
    expect(names).toEqual(['Tim Roth', 'Lea Sommer', 'Jo Keller'])
    expect(host.textContent).toContain('Quiet for 30 days')
    expect(host.textContent).toContain('2 new PRs')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.tr-dots')).getAttribute('aria-label')).toBe(
      '0 of 2 this week',
    )
    expect(host.textContent).toContain('Paused for now')
    // The connection request waits on top.
    expect(host.textContent).toContain('Mia')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Confirm'))))
    expect(mocks.posts).toContainEqual(['/api/trainer/requests/answer', { id: 'gr9', accept: true }])
  })
  it('searches and filters', async () => {
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    await Promise.resolve(click(requiredTestValue(byText(host, 'PRs'))))
    expect([...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)).toEqual(['Lea Sommer'])
  })
  // The search field hands over its event: the list used to take the event itself as the query.
  it('finds a member by name', async () => {
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    interact(() => typeInto(host.querySelector('[aria-label="Search members"]'), 'tim'))
    expect([...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)).toEqual(['Tim Roth'])
  })
  it('opens a member, and assigns to several at once', async () => {
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    await Promise.resolve(click(host.querySelectorAll<HTMLElement>('.tr-row-b')[1]))
    expect(mocks.navs).toContain('/trainer/m/u_lea')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Select'))))
    for (const b of host.querySelectorAll<HTMLElement>('.tr-row .chk')) await Promise.resolve(click(b))
    expect(requiredTestValue(host.querySelector<HTMLElement>('.tr-bulk')).textContent).toContain('3 selected')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Assign a routine'))))
    expect(useUI.getState().sheets.length).toBe(1)
    // The sheet says per person how it will land, before anything is sent.
    const sheet = mountTopSheet(mounted)
    expect(sheet.textContent).toContain('Added directly')
    expect(sheet.textContent).toContain('As a suggestion')
    expect(sheet.textContent).toContain('Skipped, plans not shared')
    await Promise.resolve(click(requiredTestValue(byText(sheet, 'Send to 2'))))
    expect(requiredTestValue(mocks.posts.find((p) => p[0] === '/api/trainer/assign'))[1]).toMatchObject({
      routineId: 'm1',
    })
    expect(
      requiredTestValue(mocks.posts.find((p) => p[0] === '/api/trainer/assign'))[1].memberIds.sort((a, b) =>
        String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0,
      ),
    ).toEqual(['u_jo', 'u_lea', 'u_tim'])
  })
  it('nobody else: no roles, no dashboard', async () => {
    setRoles(false, false)
    render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    expect(mocks.navs).toContain('redirect:/home')
    expect(mocks.calls.length).toBe(0)
  })
})

describe('one member', () => {
  it('shows only the shared tabs, the comments, and who assigned what', async () => {
    mocks.params = { id: 'u_lea' }
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    expect(mocks.calls.some((c) => c.startsWith('/api/trainer/member?id=u_lea'))).toBe(true)
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('.tr-tabs button')].map((b) => b.textContent)
    expect(tabs).toEqual(['Overview', 'Workouts', 'Plan', 'You'])
    expect(host.textContent).toContain('Not shared: Body weight, Body measurements, Progress photos, Notes.')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Workouts'))))
    expect(host.textContent).toContain('Lovely bench')
    expect(byText(host, 'Correct')).toBeUndefined()
    expect(byText(host, 'Log a workout')).toBeUndefined()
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
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    await Promise.resolve(click(requiredTestValue(byText(host, 'Workouts'))))
    expect(host.textContent).toContain('Corrected by Marco')
    await Promise.resolve(click(requiredTestValue(byText(host, 'Correct'))))
    const sheet = mountTopSheet(mounted)
    expect(sheet.textContent).toContain('Correct this workout')
    const save = byText(sheet, 'Save')
    expect(requiredTestValue(save).disabled).toBe(true) // nothing changed yet
    interact(() => typeInto(sheet.querySelector('[aria-label="Set 2: reps"]'), '5'))
    await Promise.resolve(click(requiredTestValue(byText(sheet, 'Save'))))
    expect(mocks.posts.at(-1)).toEqual([
      '/api/trainer/ops',
      { memberId: 'u_lea', ops: [{ op: 'workout.edit', id: 'w1', sets: [{ e: 0, s: 1, ex: '0025', r: 5 }] }] },
    ])
    // Log a workout: the button is there at "Change directly".
    await Promise.resolve(click(requiredTestValue(byText(host, 'Log a workout'))))
    const add = mountTopSheet(mounted)
    expect(add.textContent).toContain('For a session you ran together.')
    expect([...add.querySelectorAll<HTMLElement>('.tr-pick-i')].length).toBe(1) // her recent exercise as a quick pick
    const pick = requiredTestValue(add.querySelector<HTMLButtonElement>('.tr-pick-i'))
    interact(() => pick.click())
    const first = requiredTestValue(add.querySelector<HTMLInputElement>('[aria-label="Set 1: reps"]'))
    interact(() => {
      first.focus()
      typeInto(first, '5')
    })
    expect(document.activeElement).toBe(first)
    interact(() => typeInto(first, '50'))
    await Promise.resolve(click(requiredTestValue(byText(add, 'Save'))))
    expect(requiredTestValue(mocks.posts.at(-1))[1].ops[0]).toMatchObject({
      op: 'workout.add',
      workout: { entries: [{ id: '0025', sets: [{ w: 0, r: 50 }] }] },
    })
    // Measurements at "Suggest": the button says so.
    await Promise.resolve(click(requiredTestValue(byText(host, 'Body'))))
    await Promise.resolve(click(requiredTestValue(byText(host, 'Suggest a check-in'))))
    const ms = mountTopSheet(mounted)
    interact(() => typeInto(ms.querySelector('[aria-label="Waist"]'), '80'))
    await Promise.resolve(click(requiredTestValue(byText(ms, 'Send'))))
    expect(requiredTestValue(mocks.posts.at(-1))[1].ops[0]).toMatchObject({
      op: 'measurement.put',
      values: { waist: 80 },
    })
  })
  it('says it plainly when the connection ended', async () => {
    mocks.params = { id: 'u_lea' }
    mocks.answers['/api/trainer/member'] = undefined
    delete mocks.answers['/api/trainer/member']
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    expect(host.querySelector<HTMLElement>('[role=alert]')).toBeTruthy()
  })
})

describe('the gym lead', () => {
  it('sees the gym: its trainers, its members, who shares with them', async () => {
    setRoles(false, true)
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
    const host = render(() => <TrainerPage params={mocks.params} pathname="/trainer" />)
    await settle()
    await settle()
    expect(requiredTestValue(host.querySelector<HTMLElement>('h1')).textContent).toBe('FitBox')
    expect(host.textContent).toContain('Shares nothing with you')
    await Promise.resolve(click(requiredTestValue(byText(host, 'No trainer'))))
    expect([...host.querySelectorAll<HTMLElement>('.tr-row-t')].map((n) => n.textContent)).toEqual(['Ruth'])
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('.tr-row-b')).disabled).toBe(true)
  })
})
