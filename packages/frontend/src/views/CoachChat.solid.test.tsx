/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The chat is where a plan is imported. These pin that the Import button applies the pending
// plan through the store, writes the decision into the thread, and leaves today startable.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { apiClient } from '../lib/api-client.ts'
import { effectiveRoutine } from '../lib/history.ts'
import { todayISO } from '../lib/format.ts'
import { useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact } from '../test-mount.ts'
import { mountTopSheet } from '../components/sheets/top-sheet.test-util.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

const TODAY_WD = new Date(todayISO() + 'T12:00:00').getDay()
const bundle = (week: Record<string, string>) => ({
  opengym_plan: 1,
  name: 'Coach plan',
  summary: 'a plan',
  week,
  routines: [
    {
      id: 'x1',
      name: 'Full body A',
      emoji: '💪',
      why: 'first',
      ex: [
        {
          id: '0001',
          sets: 3,
          reps: 10,
          mode: 'reps',
          why: 'because',
          note: 'Slow on the way down',
          subs: ['0002', 7],
        },
      ],
    },
    { id: 'x2', name: 'Full body B', emoji: '🏋️', ex: [{ id: '0002', sets: 3, reps: 8, mode: 'reps' }] },
  ],
  customEx: [],
})
const everyDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, 'x1']))
const JOB = { id: 'j1', kind: 'create', state: 'running', startedAt: Date.now() }
const REVIEW = {
  id: 'r1',
  kind: 'review',
  summary: 'a reading',
  changes: [
    { id: 'a', type: 'week', target: { weekday: 1 }, before: null, after: null, why: 'rest' },
    {
      id: 'b',
      type: 'add-routine',
      target: {},
      before: null,
      after: { name: 'Legs', ex: [{ id: '0001', sets: 3, reps: 10 }] },
      why: 'legs',
    },
  ],
}

let server: t.CoachServer
const S = () => useStore.getState().S
const lastLine = () => requiredTestValue(t.chat().at(-1))
const lastLog = () => requiredTestValue(S().coach?.log?.at(-1))
const mount = async (status: t.Status, opts: { S?: ProfileState; community?: boolean } = {}) => {
  t.setUp({ S: opts.S, config: { coach: { enabled: true, community: !!opts.community } } })
  server.status = { ...t.IDLE, ...status }
  await t.mountChat()
}
const resolved = () => server.calls.filter((c) => c.path === '/api/coach/pending/resolve').map((c) => c.body)

beforeEach(() => {
  server = t.serveCoach(apiClient)
  // The pending slot empties once it was decided, as the server's does.
  server.on['/api/coach/pending/resolve'] = () => {
    server.status = { ...server.status, pending: null }
    return { ok: true }
  }
})
afterEach(t.unmountChat)

describe('the Coach chat', () => {
  it('opens with the questionnaire summary and pitches the plan as a card with routine tabs', async () => {
    await mount({ pending: { id: 'p1', kind: 'create', bundle: bundle(everyDay) } })
    expect(t.host.textContent).toContain('Build muscle')
    expect(t.host.textContent).toContain('3 days a week')
    expect(t.host.textContent).toContain('has a suggestion for you')
    expect(t.textarea().placeholder).toBe('What should change?')
    const tabs = [...t.host.querySelectorAll<HTMLElement>('.pcard-tab')]
    expect(tabs).toHaveLength(2)
    expect(t.host.textContent).toContain('because')
    expect(t.host.textContent).toContain('Slow on the way down')
    expect(t.host.textContent).toContain('Backups: ')
    await t.click(tabs[1])
    expect(t.host.querySelector('.pcard-rt-h b')?.textContent).toContain('Full body B')
    expect(tabs[1]?.classList.contains('on')).toBe(true)
  })

  it('imports the plan through the store, records it in the thread, and leaves today startable', async () => {
    await mount({ pending: { id: 'p1', kind: 'create', bundle: bundle(everyDay) } })
    expect(S().routines).toHaveLength(0) // nothing before the tap
    const asked = server.count('/api/coach/status')
    await t.click(t.byText(/Import this plan/))
    expect(S().routines).toHaveLength(2)
    expect(requiredTestValue(S().week)[TODAY_WD]).toBeTruthy()
    expect(effectiveRoutine(S(), todayISO())?.ex.length).toBeGreaterThan(0)
    expect(lastLine().kind).toBe('applied')
    expect(S().coach?.snapshots).toHaveLength(1)
    expect(server.count('/api/coach/status')).toBe(asked + 1)
    expect(resolved()).toEqual([{ accepted: ['plan'] }])
    expect(t.toast).toHaveBeenCalledWith('Your plan is live')
  })

  it('discards the plan only after the confirm', async () => {
    await mount({ pending: { id: 'p1', kind: 'create', bundle: bundle(everyDay) } })
    await t.click(t.byText(/^Discard$/))
    expect(resolved()).toEqual([])
    const sheet = t.topSheet()
    expect(sheet.textContent).toContain('Discard this plan?')
    await t.click(t.byText(/^Discard$/, sheet))
    expect(S().routines).toHaveLength(0)
    expect(lastLine().kind).toBe('dismissed')
    expect(resolved()).toEqual([{ dismissed: true }])
  })

  it('leaves the week alone when the schedule switch is off', async () => {
    await mount({ pending: { id: 'p1', kind: 'create', bundle: bundle(everyDay) } })
    const sw = t.host.querySelector<HTMLElement>('[role="switch"]')
    expect(sw?.getAttribute('aria-checked')).toBe('true')
    await t.click(sw)
    await t.click(t.byText(/Import this plan/))
    expect(Object.keys(requiredTestValue(S().week)).filter((d) => S().week?.[Number(d)]?.length)).toHaveLength(0)
    expect(S().routines).toHaveLength(2)
  })

  // Full QA 146: "make me 3 routines" in the chat comes back as a plan with no week. The switch
  // was on by default, and importing replaced the whole week with rest days.
  it('keeps the week when the routines asked for in the chat come without one', async () => {
    await mount(
      { pending: { id: 'p1', kind: 'create', bundle: bundle({}) } },
      {
        S: t.profile({
          routines: [{ id: 'old', name: 'Old', ex: [{ id: '0001', sets: 3, reps: 5 }] }],
          week: { 1: ['old'], 4: ['old'] },
        }),
      },
    )
    expect(t.host.querySelector('[role="switch"]')).toBeNull()
    expect(t.host.textContent).not.toContain('Use this weekly schedule')
    await t.click(t.byText(/Import this plan/))
    expect(S().week).toEqual({ 1: ['old'], 4: ['old'] })
    expect(S().routines).toHaveLength(3)
    expect(lastLine().text).toContain('Your week is unchanged')
  })

  it('shows the typing bubble with an estimate while a job runs, and disables the composer', async () => {
    await mount({ job: JOB })
    expect(t.host.querySelector('.typing')).toBeTruthy()
    expect(t.host.textContent).toContain('Building your plan… This usually takes a minute or two.')
    expect(t.host.textContent).toContain('Feel free to leave, it keeps going.')
    expect(t.textarea().disabled).toBe(true)
  })

  it("caps the composer at the admin's configured message length, not the old 1000-char default (issue #267)", async () => {
    await mount({})
    expect(t.textarea().getAttribute('maxlength')).toBe('2200')
  })

  it('falls back to 1000 while the status poll has not answered yet', async () => {
    await mount({ maxMessageLen: undefined })
    expect(t.textarea().getAttribute('maxlength')).toBe('1000')
  })

  it('applies the accepted subset of a review and logs it', async () => {
    await mount({ pending: REVIEW })
    const boxes = [...t.host.querySelectorAll<HTMLElement>('[role="checkbox"]')]
    expect(boxes).toHaveLength(2)
    expect(S().routines).toHaveLength(0)
    await t.click(boxes[0]) // drop the week change
    await t.click(t.byText(/Apply 1 change/))
    expect(S().routines.map((r) => r.name)).toEqual(['Legs'])
    expect(lastLine().kind).toBe('applied')
    expect(lastLog().decisions).toEqual([
      expect.objectContaining({ status: 'accepted' }),
      expect.objectContaining({ status: 'rejected' }),
    ])
    expect(resolved()).toEqual([{ accepted: ['b'], rejected: ['a'] }])
  })

  it('with nothing ticked, Apply asks to dismiss and changes nothing by itself', async () => {
    await mount({ pending: REVIEW })
    for (const box of t.host.querySelectorAll('[role="checkbox"]')) await t.click(box)
    await t.click(t.byText(/Apply nothing/))
    expect(S().coach?.log).toEqual([])
    const sheet = t.topSheet()
    expect(sheet.textContent).toContain('Dismiss these suggestions?')
    await t.click(t.byText(/^Cancel$/, sheet))
    expect(S().routines).toHaveLength(0)
    expect(resolved()).toEqual([])
  })

  it('greys out a suggestion the plan has moved past, as the plan is edited', async () => {
    await mount(
      {
        pending: {
          ...REVIEW,
          changes: [
            { id: 'n', type: 'rename-routine', target: { routineId: 'r' }, before: 'Old', after: 'New', why: 'x' },
          ],
        },
      },
      { S: t.profile({ routines: [{ id: 'r', name: 'Old', ex: [] }] }) },
    )
    expect(t.host.querySelectorAll('[role="checkbox"]')).toHaveLength(1)
    const row = t.host.querySelector('.pcard-chg')
    interact(() => useStore.getState().update((s) => Object.assign(s.routines[0] ?? {}, { name: 'Mine' })))
    expect(t.host.querySelector('.pcard-chg')).toBe(row) // marked in place
    expect(t.host.textContent).toContain('so it can’t be applied')
    expect(t.host.querySelectorAll('[role="checkbox"]')).toHaveLength(0)
  })

  it('keeps an applied review in the thread as a card that opens the whole proposal', async () => {
    await mount({ pending: REVIEW })
    await t.click(t.host.querySelector('[role="checkbox"]'))
    await t.click(t.byText(/Apply 1 change/))
    const recap = t.host.querySelector<HTMLElement>('.recap')
    expect(recap?.textContent).toContain('1 accepted · 1 declined')
    expect(recap?.querySelectorAll('.recap-chip.yes')).toHaveLength(1)
    expect(recap?.querySelectorAll('.recap-chip.no')).toHaveLength(1)
    expect(lastLine().ref).toBe(lastLog().id)
    await t.click(recap)
    const sheet = t.topSheet()
    expect(sheet.textContent).toContain('a reading')
    expect(sheet.querySelectorAll('.pcard-chg')).toHaveLength(2)
    expect(sheet.textContent).toContain('Accepted')
    expect(sheet.textContent).toContain('Declined')
  })

  it('shows a debrief with its score ring and files it on "Got it"', async () => {
    await mount({
      pending: {
        id: 'd1',
        kind: 'debrief',
        workout: { id: 'w1', name: 'Push', d: '2026-08-29' },
        summary: 'ok',
        score: 8,
        highlights: ['a'],
        watch: [],
        nextTime: ['b'],
      },
    })
    expect(t.host.querySelector<HTMLElement>('.deb-ring')?.style.getPropertyValue('--pct')).toBe('0.8')
    expect(t.host.textContent).toContain('Good session')
    expect(t.host.textContent).toContain('What went well')
    expect(t.host.textContent).not.toContain('Worth watching')
    await t.click(t.byText(/Got it/))
    expect(lastLog()).toMatchObject({ kind: 'debrief', score: 8 })
    expect(lastLine()).toMatchObject({ kind: 'debrief', ref: lastLog().id })
  })

  it('lays the plan’s week out from the day the week is set to start on', async () => {
    const days = (sel: string) => [...t.host.querySelectorAll(sel)].map((d) => d.textContent)
    const pending = { id: 'p1', kind: 'create', bundle: bundle({ 0: 'x1', 1: 'x2' }) }
    await mount({ pending }, { S: t.profile({ weekStart: 1 }) })
    expect(days('.pcard-wd')).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'])
    interact(() =>
      useStore.getState().update((s) => {
        s.weekStart = 0
      }),
    )
    expect(days('.pcard-wd')).toEqual(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'])
    expect(days('.pcard-wd.on')).toEqual(['Su', 'Mo'])
  })

  it('offers the quick actions only when nothing is running', async () => {
    await mount({})
    expect(t.byText(/Review my training/)).toBeTruthy()
    expect(t.byText(/Last workout/)).toBeFalsy() // no workout logged yet
    t.unmountChat()
    await mount({ job: { ...JOB, kind: 'review' } })
    expect(t.byText(/Review my training/)).toBeFalsy()
  })

  it('offers the comparison only when the instance allows it', async () => {
    await mount({})
    expect(t.byText(/^Compare$/)).toBeFalsy()
    t.unmountChat()
    await mount({}, { community: true })
    expect(t.byText(/^Compare$/)).toBeTruthy()
  })
})

describe('the thread', () => {
  it('answers a question once, with what it offers to do and the pages it read, and tells the server', async () => {
    const pending = {
      id: 'q1',
      kind: 'ask',
      answer: 'About two minutes.',
      actions: [{ type: 'note', text: 'Rests two minutes' }],
      sources: [{ url: 'https://e.org/a', title: 'A study' }],
    }
    await mount({ pending })
    expect(t.replies()).toEqual([expect.objectContaining({ text: 'About two minutes.', pid: 'q1' })])
    expect(resolved()).toEqual([{ accepted: ['ask'] }])
    expect(t.host.querySelector('.coach-act')?.textContent).toContain('Remember this')
    expect(t.host.querySelector('.coach-src a')?.getAttribute('href')).toBe('https://e.org/a')
    t.unmountChat()
    // A poll elsewhere still shows it pending: it is not written a second time.
    server.status = { ...t.IDLE, pending }
    await t.mountChat()
    expect(t.replies()).toHaveLength(1)
  })

  it('keeps every row in place when a line is added, and scrolls to the end', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
    try {
      await mount({})
      const answers = requiredTestValue(t.host.querySelector('li'))
      expect(scrolled).toHaveBeenCalledTimes(1)
      interact(() =>
        useStore.getState().update((s) => {
          s.coach?.chat?.push({ id: 'c2', role: 'coach', kind: 'text', text: 'Hello again', at: 2 })
        }),
      )
      expect(t.host.querySelector('li')).toBe(answers) // the row it is in was not drawn again
      expect(t.host.textContent).toContain('Hello again')
      expect(scrolled).toHaveBeenCalledTimes(2)
      interact(() => useStore.getState().update((s) => void (s.theme = 'light')))
      expect(scrolled).toHaveBeenCalledTimes(2) // an edit elsewhere does not move the page
    } finally {
      scrolled.mockRestore()
    }
  })

  it('shows the day’s run count only where there is a limit', async () => {
    await mount({ cap: { used: 3, limit: 10 } })
    expect(t.host.querySelector('.composer-cap')?.textContent).toBe('3 of 10 Coach runs used today')
    t.unmountChat()
    await mount({ cap: { used: 3, limit: 0 } })
    expect(t.host.querySelector('.composer-cap')).toBeNull()
  })
})

describe('the menu', () => {
  const openMenu = async () => {
    await t.click(t.host.querySelector('[aria-label="More"]'))
    return t.topSheet()
  }

  it('leaves out what would start a job while one is running', async () => {
    await mount({ job: JOB })
    const menu = await openMenu()
    const rows = [...menu.querySelectorAll('.lrow-t')].map((r) => r.textContent)
    expect(rows).toEqual([
      'Everything the Coach proposed',
      'Edit my answers',
      'Automatic reviews',
      'What the Coach sees',
      'AI data sharing',
    ])
  })

  it('opens what the Coach sees, the data sharing list and the history', async () => {
    await mount({})
    for (const [row, title] of [
      [/What the Coach sees/, 'What the Coach sees'],
      [/Everything the Coach proposed/, 'Nothing yet.'],
    ] as const) {
      await t.click(t.byText(row, await openMenu()))
      expect(t.topSheet().textContent).toContain(title)
      interact(() => useUI.setState({ sheets: [] }))
    }
    await t.click(t.byText(/AI data sharing/, await openMenu()))
    const sharing = t.topSheet()
    await t.settle()
    expect(sharing.textContent).toContain('Nothing allowed yet')
  })

  it('switching automatic reviews on asks the data-sharing question, and "Not now" leaves them off', async () => {
    await mount({})
    server.on['/api/coach/disclosure'] = () => ({ provider: 'openai', host: 'api.openai.com', categories: [] })
    await t.click(t.byText(/Automatic reviews/, await openMenu()))
    const cadence = t.topSheet()
    const choose = async () => {
      await t.click(t.byText(/^When/, cadence))
      await t.click(t.byText(/^Weekly/, t.topSheet()))
    }
    await choose()
    const ask = t.topSheet()
    expect(ask.textContent).toContain('Send your training to OpenAI?')
    await t.click(t.byText(/^Not now$/, ask))
    expect(S().coach?.cadence ?? 'off').toBe('off')
    expect(t.toast).not.toHaveBeenCalled()
    await choose()
    await t.click(t.byText(/^Allow$/, t.topSheet()))
    expect(S().coach?.cadence).toEqual({ weekly: { day: 0, time: '18:00' } })
    expect(cadence.textContent).toContain('Sunday')
  })

  it('undoes the last changes only after the confirm', async () => {
    await mount({ pending: REVIEW })
    await t.click(t.byText(/Apply 2 changes/))
    expect(S().routines).toHaveLength(1)
    await t.click(t.byText(/Undo the last Coach changes/, await openMenu()))
    expect(S().routines).toHaveLength(1)
    await t.click(t.byText(/^Undo$/, t.topSheet()))
    expect(S().routines).toHaveLength(0)
    expect(lastLine().kind).toBe('reverted')
    expect(t.toast).toHaveBeenLastCalledWith('Plan restored')
  })

  it('improves only the routine that was picked', async () => {
    await mount({}, { S: t.profile({ routines: [{ id: 'r', name: 'Push', ex: [] }] }) })
    server.on['/api/coach/review'] = () => ({ job: { id: 'j9' } })
    await t.click(t.byText(/Improve a routine/))
    await t.click(t.byText(/Push/, mountTopSheet([])))
    const review = requiredTestValue(server.calls.find((c) => c.path === '/api/coach/review'))
    expect((review.body as { note: string }).note).toContain('Focus only on my routine “Push”.')
    expect(t.chat().some((m) => m.text === 'Improve my routine “Push”.')).toBe(true)
  })
})
