/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// "Ask the Coach" on an exercise mid-workout: the question goes out with the exercise and the
// reason, and the answer comes back as cards that change only this workout when applied.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { apiClient } from '../lib/api-client.ts'
import { JOB_ERRORS } from '../lib/coach-errors.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import * as t from '../views/coach-chat/chat-screen.test-util.ts'
import { IDLE_MS, POLL_MS } from './coach/create-coach-status.solid.ts'
import { loadWorkoutCoachSheet, workoutCoachSheet } from './sheets/solid-sheets-lazy.ts'
import { mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'
import AdaptProposal from './workout-coach/AdaptProposal.solid.tsx'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

const BENCH = '0025',
  CURL = '0294'
const ADAPT = '/api/coach/adapt'
const RESOLVE = '/api/coach/pending/resolve'
const JOB = { id: 'j1', kind: 'adapt', state: 'running', startedAt: 1 }
const set = (w: number, r: number, done = false) => ({ w, r, done })
const profile = () =>
  t.profile({
    active: {
      id: 'act-1',
      cur: 0,
      entries: [
        {
          id: BENCH,
          rid: 'push',
          target: { sets: 3, reps: 5, weight: 80 },
          sets: [set(80, 5, true), set(80, 5), set(80, 5)],
        },
        { id: CURL, rid: 'push', target: { sets: 3, reps: 10, weight: 14 }, sets: [set(14, 10), set(14, 10)] },
      ],
    },
  })
const adapt = () => ({
  id: 'p1',
  kind: 'adapt',
  activeId: 'act-1',
  summary: 'Short on time: trim the curls.',
  focus: { entry: 1, exId: CURL, reason: 'short' },
  changes: [
    { id: 'a0', type: 'sets', entry: 1, exId: CURL, sets: 1, before: 2, why: 'One good set is enough today.' },
    { id: 'a1', type: 'rest', entry: 0, exId: BENCH, rest: 120, why: 'A longer break keeps the bench sets clean.' },
  ],
})

let server: t.CoachServer
let host: HTMLElement
const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const entry = (i: number) => requiredTestValue(S().active?.entries[i])
const button = (text: string) => t.byText(new RegExp(text), host)
const open = async (reason?: string) => {
  workoutCoachSheet(1, reason) // the React workout's way in: the lazy opener
  await t.settle()
  host = mountTopSheet(mounted)
  await t.settle()
}
const resolved = () => server.calls.filter((c) => c.path === RESOLVE).map((c) => c.body)

beforeAll(() => loadWorkoutCoachSheet())
beforeEach(() => {
  server = t.serveCoach(apiClient)
  server.on[ADAPT] = () => ({ job: { id: 'j1' } })
  t.setUp({ S: profile() })
})
afterEach(() => {
  unmountAll(mounted)
  vi.useRealTimers()
})

describe('Ask the Coach mid-workout', () => {
  it('asks with the exercise and the reason picked, and the workout as it is', async () => {
    await open()
    expect(host.textContent).toContain('Dumbbell Biceps Curl')
    expect(button('Ask the Coach')?.disabled).toBe(true)
    await t.click(button('It hurts'))
    const field = requiredTestValue(host.querySelector<HTMLInputElement>('input'))
    expect(field.placeholder).toContain('what movement hurts')
    await t.click(button('Short on time'))
    expect(button('Short on time')?.getAttribute('aria-pressed')).toBe('true')
    expect(button('It hurts')?.getAttribute('aria-pressed')).toBe('false')
    interact(() => typeInto(field, ' ten minutes '))
    expect(server.count(ADAPT)).toBe(0)
    await t.click(button('Ask the Coach'))
    const ask = requiredTestValue(server.calls.find((c) => c.path === ADAPT))
    expect(ask.body).toMatchObject({ entry: 1, reason: 'short', text: 'ten minutes', activeId: 'act-1' })
    expect((ask.body as { today: { entries: unknown[] } }).today.entries).toHaveLength(2)
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Looking at your workout')
  })

  it('opens on the reason it was given, and not on one it does not know', async () => {
    await open('busy')
    expect(button('Machine’s taken')?.getAttribute('aria-pressed')).toBe('true')
    unmountAll(mounted)
    await open('nonsense')
    expect(host.querySelector('[aria-pressed="true"]')).toBeNull()
  })

  it('is busy at once: the button is off until the server has answered', async () => {
    const answer = t.deferred()
    server.on[ADAPT] = () => answer.promise
    await open('busy')
    await t.click(button('Ask the Coach'))
    expect(button('Ask the Coach')?.disabled).toBe(true)
    answer.resolve({ job: { id: 'j1' } })
    await t.settle()
    expect(server.count(ADAPT)).toBe(1)
  })

  it('a refusal is said by its class; "Not now" says nothing and sends nothing', async () => {
    server.on[ADAPT] = () => {
      throw t.refusal('already thinking', 'busy')
    }
    await open('busy')
    await t.click(button('Ask the Coach'))
    expect(host.textContent).toContain(JOB_ERRORS.busy)
    server.on['/api/coach/disclosure'] = () => ({ provider: 'openai', host: 'api.openai.com', categories: [] })
    await t.click(button('Ask the Coach'))
    expect(host.textContent).not.toContain(JOB_ERRORS.busy)
    await t.click(t.byText(/^Not now$/, mountTopSheet(mounted)))
    expect(server.count(ADAPT)).toBe(1)
    expect(host.querySelector('.adapt-reasons')).toBeTruthy()
  })

  it('applies only the ticked cards, to this workout, and says so', async () => {
    server.status = { ...t.IDLE, pending: adapt() }
    await open()
    const cards = [...host.querySelectorAll('.pcard-chg')]
    expect(cards).toHaveLength(2)
    expect(entry(1).sets).toHaveLength(2) // nothing before Apply
    useUI.setState({ timer: { forIdx: 1 } } as never)
    // Untick the rest change, keep the sets one.
    await t.click(cards[1]?.querySelector('[role="checkbox"]'))
    await t.click(button('Apply 1 change'))
    expect(entry(1).sets).toHaveLength(1)
    expect(entry(0).target?.restSec).toBeUndefined()
    expect(entry(0).sets?.[0]?.done).toBe(true)
    expect(S().coach?.log?.[0]).toMatchObject({ kind: 'adapt', proposalId: 'p1' })
    expect(resolved()).toEqual([{ accepted: ['a0'], rejected: ['a1'] }])
    expect(useUI.getState().timer).toMatchObject({ forIdx: 1 })
    expect(t.toast).toHaveBeenCalledWith('1 change made to this workout')
    expect(useUI.getState().sheets).toEqual([]) // closed
    useUI.setState({ timer: null })
  })

  it('"Not now" keeps the workout as it is and tells the server', async () => {
    server.status = { ...t.IDLE, pending: adapt() }
    await open()
    await t.click(button('Not now'))
    expect(entry(1).sets).toHaveLength(2)
    expect(S().coach?.log?.[0]).toMatchObject({ kind: 'adapt', dismissed: true })
    expect(resolved()).toEqual([{ dismissed: true }])
  })

  it('a card that no longer fits as the workout moves on can not be ticked', async () => {
    server.status = { ...t.IDLE, pending: adapt() }
    await open()
    interact(() => useStore.getState().update((s) => void s.active?.entries.splice(1, 1)))
    expect(host.textContent).toContain('Your workout moved on, so this one no longer fits.')
    expect(host.querySelectorAll('[role="checkbox"]')).toHaveLength(1)
    expect(button('Apply 1 change')).toBeTruthy()
  })

  it('a proposal for a workout that has ended can only be dismissed', async () => {
    useStore.setState({ S: { ...S(), active: null } } as never)
    const done = vi.fn()
    host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    interact(() => root.render(() => <AdaptProposal p={adapt()} onDone={done} />))
    expect(host.textContent).toContain('That workout is over')
    expect(button('Apply')).toBeFalsy()
    await t.click(button('Dismiss'))
    expect(resolved()).toEqual([{ dismissed: true }])
    expect(done).toHaveBeenCalledTimes(1)
  })
})

describe('the answer', () => {
  const last = { id: 'j1', kind: 'adapt', outcome: 'nochange', reading: 'Looks fine, carry on.' }

  it('says so when the Coach sees nothing to change, for the run this sheet started only', async () => {
    server.status = { ...t.IDLE, last }
    await open('busy')
    // Nothing sent from this sheet yet, so an older outcome is not shown as this answer.
    expect(host.textContent).not.toContain('Looks fine')
    await t.click(button('Ask the Coach'))
    expect(host.textContent).toContain('Looks fine, carry on.')
    await t.click(button('Done'))
    expect(useUI.getState().sheets).toEqual([])
  })

  it('says what went wrong when the run failed', async () => {
    server.on[ADAPT] = () => {
      server.status = { ...t.IDLE, last: { ...last, outcome: 'failed', errorClass: 'quota' } }
      return { job: { id: 'j1' } }
    }
    await open('busy')
    await t.click(button('Ask the Coach'))
    expect(host.textContent).toContain(JOB_ERRORS.quota)
  })

  it('is waited for every three seconds, and no longer once the sheet is closed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    const elapse = async (ms: number) => {
      await interactAsync(() => vi.advanceTimersByTimeAsync(ms))
      await t.settle()
    }
    server.status = { ...t.IDLE, job: JOB }
    await open()
    expect(host.querySelector('[role="status"]')).toBeTruthy()
    await elapse(POLL_MS)
    expect(server.count('/api/coach/status')).toBe(2)
    unmountAll(mounted)
    await elapse(IDLE_MS * 2)
    expect(server.count('/api/coach/status')).toBe(2)
  })
})
