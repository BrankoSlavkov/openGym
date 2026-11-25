import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The intake questionnaire: the eight-screen state machine the Coach opens with, and the same
// eight screens again as the profile editor behind `?edit=1`.
//
// What is worth pinning here is not that the screens render — it is the order they run in, the
// two answers that gate Continue, what reaches the store when the last button is pressed, and
// the two paths that are awkward to reach by hand: a plan request that fails after the answers
// are already saved, and the editor's rule about not opening a second conversation.
//
// coach.ts is deliberately NOT mocked: `hasConsent`, `emptyCoach`, `appendChat` and
// `coachAvailable` are the contract this screen is written against, so the tests run the real
// ones. DEMO is false in a test build, which is the web gate.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import CoachIntake from './CoachIntake.tsx'
import { requestPlan, disclosure } from '../lib/coach-api.ts'
import { CONSENT_VERSION } from '../lib/coach.ts'
import { consentTarget, hasAiConsent, aiConsents, _resetAiConsent } from '../lib/coach-consent.ts'
import type { PostCoachPlan202 } from '../generated/models/postCoachPlan202.ts'
import type { DemoJob } from '../lib/coach-demo.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


// Older or unreachable servers can omit the disclosure or return only part of it.
const disclosureMock = vi.mocked(disclosure as () => Promise<{
  provider?: string
  providerLabel?: string
  host?: string
  categories?: string[]
  payer?: string
} | null>)

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, user: null as null | { uid: string; name: string; }, config: null as null | { coach: { enabled: boolean; }; } | { allow_guest: boolean; } | { coach: { enabled: boolean; providerLabel: string; }; }, search: '', nav: vi.fn(), toast: vi.fn() ,
snapshot: () => ({
    S: state.S,
    user: state.user,
    config: state.config,
    ready: true,
    refreshConfig: async () => state.config,
    update: (mut: (state: import('../lib/domain-types.ts').AppState) => void) => mut(requiredTestValue(state.S)),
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
  const snap = () => ({ toast: (...a: Parameters<NonNullable<typeof mocks.toast>>) => mocks.toast(...a), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({
  useNavigate: () => mocks.nav,
  useSearchParams: () => [new URLSearchParams(mocks.search), vi.fn()],
}))
vi.mock('../lib/coach-api.ts', () => ({
  requestPlan: vi.fn(() => Promise.resolve({})),
  disclosure: vi.fn(() => Promise.resolve(null)),
  JOB_ERRORS: { busy: 'the app’s busy line' },
  ensureAiConsent: vi.fn(() => Promise.resolve(true)),
  coachVia: () => 'server',
  isDeclined: (e: { code: string }) => e?.code === 'declined',
}))

let host: HTMLElementTagNameMap['div'], root: TestRoot
const fresh = (): import('../lib/domain-types.ts').AppState => ({
  unit: 'kg',
  lang: 'en',
  customEx: [],
  workouts: [],
  bodyweight: [],
  exWeights: {},
  dayPlan: {},
  routines: [],
  week: {},
})

beforeEach(() => {
  mocks.S = fresh()
  mocks.user = { uid: 'u1', name: 'Ana' }
  mocks.config = { coach: { enabled: true } }
  mocks.search = ''
  mocks.nav.mockReset()
  mocks.toast.mockReset()
  vi.mocked(requestPlan).mockReset().mockResolvedValue({})
  disclosureMock.mockReset().mockResolvedValue(null)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(<CoachIntake />))
const settle = async () => {
  await interactAsync(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

const eyebrow = () => host.querySelector<HTMLElement>('.ob-eyebrow')?.textContent
const all = (sel: string) => [...host.querySelectorAll<HTMLElement>(sel)]
const find = (sel: string, text: string) => all(sel).find((el) => el.textContent.trim().startsWith(text))
const tap = (sel: string, text: string) => {
  const el = find(sel, text)
  expect(el, `no ${sel} starting with "${text}"`).toBeTruthy()
  void interact(() => requiredTestValue(el).click())
}
const footBtn = () => host.querySelector<HTMLButtonElement>('.ob-foot .btn')
const cont = () => interact(() => requiredTestValue(footBtn()).click())
// A wheel is driven by its keys, the spinbutton every wheel in the app is for a screen reader.
const spin = (el: { dispatchEvent: (arg0: KeyboardEvent) => void }, key: string) =>
  interact(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
// An <input> is driven through the prototype setter: React tracks the value there, so a bare
// el.value never reaches onChange.
const typeIn = (el: HTMLElement|null, value: string) =>
  interact(() => {
    requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
    ;requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
  })

// Walk the flow to a named screen, answering only what Continue is actually waiting for — so
// a test that already made its own choice keeps it.
const walkTo = (target: string) => {
  for (let i = 0; i < 12 && eyebrow() !== target; i++) {
    if (eyebrow() === 'Before we start') {
      tap('button', 'I understand')
      continue
    }
    if (requiredTestValue(footBtn()).disabled) {
      if (eyebrow() === 'Your goal') tap('.ob-choice', 'Build muscle')
      else if (eyebrow() === 'Experience') tap('.ob-choice', 'Training regularly')
    }
    void cont()
  }
  expect(eyebrow()).toBe(target)
}

describe('CoachIntake — who gets in', () => {
  it('sends you home and renders nothing when the Coach is not available', () => {
    mocks.config = { coach: { enabled: false } }
    void mount()
    expect(mocks.nav).toHaveBeenCalledWith('/home', { replace: true })
    expect(host.textContent).toBe('')
  })

  it('needs a signed-in user as well as a server with the Coach on', () => {
    mocks.user = null
    void mount()
    expect(mocks.nav).toHaveBeenCalledWith('/home', { replace: true })
  })
})

// A cold start (a reload on #/coach/intake): the boot's /api/config was read before the session
// and has no `coach` key yet. The screen waits for the answer for this session, not home.
describe('CoachIntake — a cold start', () => {
  it('asks again and stays while the config is the one from before the session', async () => {
    mocks.config = { allow_guest: true }
    void mount()
    expect(mocks.nav).not.toHaveBeenCalledWith('/home', { replace: true })
    expect(host.textContent).toBe('')
  })
})

describe('CoachIntake — the consent screen', () => {
  it('is the first screen on a fresh profile, and is not one of the progress dots', () => {
    void mount()
    expect(eyebrow()).toBe('Before we start')
    expect(all('.ob-dot')).toHaveLength(0)
    expect(requiredTestValue(host.querySelector<HTMLButtonElement>('.ob-foot .btn')).textContent).toContain('I understand')
  })

  it('agreeing records the version the app checks for, and opens the first question', () => {
    void mount()
    tap('button', 'I understand')
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).consent).version).toBe(CONSENT_VERSION)
    expect(Date.parse(requiredTestValue(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).consent).agreedAt))).not.toBeNaN()
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).profile).toBe(null) // nothing else written yet
    expect(eyebrow()).toBe('Your goal')
    expect(all('.ob-dot')).toHaveLength(7)
  })

  it('agreeing is also the yes for the provider it names, so the data-sharing sheet does not ask again', async () => {
    localStorage.clear()
    _resetAiConsent()
    const info = {
      provider: 'openai',
      providerLabel: 'OpenAI API',
      host: 'api.openai.com',
      categories: ['plan'],
      payer: 'instance',
    }
    disclosureMock.mockResolvedValue(info)
    void mount()
    await settle()
    tap('button', 'I understand')
    await settle()
    expect(await hasAiConsent(consentTarget(info, 'server'))).toBe(true)
    expect((await aiConsents()).map((c) => c.name)).toEqual(['OpenAI'])
  })

  it('a compatible endpoint is named by its host, and a model on the LAN or an unread disclosure records nothing', async () => {
    localStorage.clear()
    _resetAiConsent()
    disclosureMock.mockResolvedValue({
      provider: 'compatible',
      providerLabel: 'OpenAI-compatible endpoint',
      host: 'llm.example.org',
      categories: ['plan'],
      payer: 'instance',
    })
    void mount()
    await settle()
    expect(host.textContent).toContain('Sent to llm.example.org')
    void interact(() => root.unmount())
    root = mountRoot(host)

    disclosureMock.mockResolvedValue({
      provider: 'compatible',
      providerLabel: 'OpenAI-compatible endpoint',
      host: '192.168.1.20:11434',
      categories: ['plan'],
      payer: 'instance',
    })
    void mount()
    await settle()
    tap('button', 'I understand')
    await settle()
    void interact(() => root.unmount())
    root = mountRoot(host)

    mocks.S = fresh()
    disclosureMock.mockResolvedValue(null)
    void mount()
    await settle()
    tap('button', 'I understand')
    await settle()
    expect(await aiConsents()).toEqual([])
  })

  it('"Not now" writes nothing at all and goes back to the plan', () => {
    void mount()
    tap('button', 'Not now')
    expect(requiredTestValue(mocks.S).coach).toBeUndefined()
    expect(mocks.nav).toHaveBeenCalledWith('/plan')
  })

  it('a returning athlete whose consent is out of date reads the new terms only, then goes back to the Coach', () => {
    // CONSENT_VERSION moved (the training line now names the session notes). The chat's redirect
    // used to replay all seven questions and end in a new plan request.
    requiredTestValue(mocks.S).coach = {
      consent: { agreedAt: '2026-09-01T00:00:00Z', version: CONSENT_VERSION - 1 },
      profile: { goal: 'strength', experience: 'intermediate', daysPerWeek: 3 },
      chat: [],
    }
    void mount()
    expect(eyebrow()).toBe('Before we start')
    expect(all('.ob-dot')).toHaveLength(0)
    tap('button', 'I understand')
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).consent).version).toBe(CONSENT_VERSION)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).profile).goal).toBe('strength') // the answers stay as they were
    expect(mocks.nav).toHaveBeenCalledWith('/coach', { replace: true })
    expect(vi.mocked(requestPlan)).not.toHaveBeenCalled()
  })

  it('the training line names the session notes, which the Coach reads', () => {
    // api/coach/core/payload.ts sends each recent session's note (cleanWorkout). The consent
    // screen listed weights, reps, times, effort and durations, and never said so.
    void mount()
    const training = all('.ob-consent-row').find((r) => requiredTestValue(r.querySelector('b')).textContent === 'Your logged training')
    expect(requiredTestValue(training).textContent).toContain('your session notes')
  })

  it('lists the built-in categories first, then whatever the server says actually goes', async () => {
    disclosureMock.mockResolvedValue({
      categories: ['plan', 'prefs'],
      providerLabel: 'Anthropic',
      payer: 'you',
      host: 'api.anthropic.com',
    })
    void mount()
    expect(all('.ob-consent-row')).toHaveLength(5) // CATEGORY_TEXT, before the call lands
    await settle()
    expect(all('.ob-consent-row')).toHaveLength(2)
    expect(host.textContent).toContain('Sent straight to api.anthropic.com with your own API key')
  })

  it('names the instance owner as the payer when the server is the one calling', async () => {
    disclosureMock.mockResolvedValue({ categories: ['plan'], providerLabel: 'Anthropic', payer: 'instance' })
    void mount()
    await settle()
    expect(host.textContent).toContain('Sent to Anthropic, running on this server under the instance owner')
  })

  it('names the provider when the phone pays but there is no host to name', async () => {
    disclosureMock.mockResolvedValue({ categories: ['plan'], providerLabel: 'Anthropic API', payer: 'you' })
    void mount()
    await settle()
    expect(host.textContent).toContain('Sent straight to Anthropic API with your own API key')
  })

  it('falls back to the server’s own label, then to a generic one, when the call fails', async () => {
    disclosureMock.mockRejectedValue(new Error('offline'))
    mocks.config = { coach: { enabled: true, providerLabel: 'Claude Agent SDK' } }
    void mount()
    await settle()
    expect(host.textContent).toContain('Sent to Claude Agent SDK, running on this server')
    expect(all('.ob-consent-row')).toHaveLength(5) // and the built-in list stands in

    void interact(() => root.unmount())
    mocks.config = { coach: { enabled: true } }
    root = mountRoot(host)
    void mount()
    await settle()
    expect(host.textContent).toContain('Sent to the configured AI provider, running on this server')
  })

  it('shows a category the app has no copy for under its own key', async () => {
    disclosureMock.mockResolvedValue({ categories: ['plan', 'sleep'], providerLabel: 'x', payer: 'instance' })
    void mount()
    await settle()
    expect(all('.ob-consent-row').map((r) => requiredTestValue(r.querySelector('b')).textContent)).toEqual(['Your plan', 'sleep'])
  })

  it('is skipped entirely once consent is on file', () => {
    requiredTestValue(mocks.S).coach = { consent: { agreedAt: '2026-09-01T00:00:00Z', version: CONSENT_VERSION }, profile: null, chat: [] }
    void mount()
    expect(eyebrow()).toBe('Your goal')
  })
})

describe('CoachIntake — the two answers that gate the flow', () => {
  it('will not leave the goal screen until one is picked', () => {
    void mount()
    tap('button', 'I understand')
    expect(requiredTestValue(footBtn()).disabled).toBe(true)
    expect(requiredTestValue(host.querySelector<HTMLElement>('.ob-hint')).textContent).toBe('Pick one to continue.')
    void cont()
    expect(eyebrow()).toBe('Your goal')

    tap('.ob-choice', 'Lose fat')
    expect(requiredTestValue(footBtn()).disabled).toBe(false)
    expect(host.querySelector<HTMLElement>('.ob-hint')).toBe(null)
    void cont()
    expect(eyebrow()).toBe('Experience')
  })

  it('will not leave the experience screen until one is picked', () => {
    void mount()
    walkTo('Experience')
    expect(requiredTestValue(footBtn()).disabled).toBe(true)
    void cont()
    expect(eyebrow()).toBe('Experience')
    tap('.ob-choice', 'New to lifting')
    void cont()
    expect(eyebrow()).toBe('Schedule')
  })

  // The app's own wheels (DurationWheel.tsx HourMinuteWheel), like every other time picker.
  it('the session wheels never go under ten minutes', () => {
    void mount()
    walkTo('Session length')
    expect(all('.ob-wheel')).toEqual([])
    const [hours, minutes] = all('.dw .dw-col')
    expect(hours.getAttribute('aria-label')).toBe('Hours')
    expect(requiredTestValue(footBtn()).disabled).toBe(false)
    spin(hours, 'Home') // 0:00 is not a session: the wheels stop at 0:10
    expect(hours.getAttribute('aria-valuenow')).toBe('0')
    expect(minutes.getAttribute('aria-valuenow')).toBe('2')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.dw-read')).textContent).toBe('0:10')
    expect(requiredTestValue(footBtn()).disabled).toBe(false)
    spin(minutes, 'ArrowDown')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.dw-read')).textContent).toBe('0:10')
    spin(minutes, 'ArrowUp')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.dw-read')).textContent).toBe('0:15')
    void cont()
    expect(eyebrow()).toBe('Equipment')
  })
})

describe('CoachIntake — moving around', () => {
  it('Back walks the steps and then leaves for the plan', () => {
    void mount()
    walkTo('Schedule')
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(eyebrow()).toBe('Experience')
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(eyebrow()).toBe('Your goal')
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(eyebrow()).toBe('Before we start')
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(mocks.nav).toHaveBeenCalledWith('/plan')
  })

  it('Back from the first screen of the editor goes to the conversation, not the plan', () => {
    mocks.search = 'edit=1'
    void mount()
    expect(eyebrow()).toBe('Your goal')
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(mocks.nav).toHaveBeenCalledWith('/coach')
  })

  it('Skip is offered only on the three optional screens, and never on the last one', () => {
    void mount()
    walkTo('Your goal')
    expect(host.querySelector<HTMLElement>('.ob-skip')).toBe(null)
    walkTo('Equipment')
    expect(host.querySelector<HTMLElement>('.ob-skip')).toBeTruthy()
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.ob-skip')).click())
    expect(eyebrow()).toBe('Limits')
    expect(host.querySelector<HTMLElement>('.ob-skip')).toBeTruthy()
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.ob-skip')).click())
    expect(eyebrow()).toBe('Almost there')
    expect(host.querySelector<HTMLElement>('.ob-skip')).toBe(null)
    expect(requiredTestValue(footBtn()).textContent).toContain('Build my plan')
  })

  it('the dots count the seven questions and follow the one on screen', () => {
    void mount()
    walkTo('Your goal')
    const at = () => all('.ob-dot').findIndex((d) => d.classList.contains('on'))
    expect(all('.ob-dot')).toHaveLength(7)
    expect(at()).toBe(0)
    walkTo('Schedule')
    expect(at()).toBe(2)
    expect(all('.ob-dot').filter((d) => d.classList.contains('done'))).toHaveLength(2)
  })
})

describe('CoachIntake — the answers themselves', () => {
  it('preferred days toggle off and back on, and stay in weekday order', () => {
    void mount()
    walkTo('Schedule')
    // The count and the weekdays are two labelled groups (owner, beta: they read as one list).
    expect(all('.ob-group').map((g) => requiredTestValue(g.querySelector<HTMLElement>('.ob-sub')).textContent)).toEqual([
      'Days per week',
      'Which days suit you? (optional)',
    ])
    expect(all('.ob-group')[0].querySelectorAll<HTMLElement>('.ob-day')).toHaveLength(7)
    expect(all('.ob-group')[1].querySelectorAll<HTMLElement>('.ob-wd')).toHaveLength(7)
    const wd = () =>
      all('.ob-wd')
        .filter((b) => b.classList.contains('on'))
        .map((b) => b.textContent)
    expect(wd()).toEqual(['Mo', 'We', 'Fr'])
    tap('.ob-wd', 'We')
    expect(wd()).toEqual(['Mo', 'Fr'])
    tap('.ob-wd', 'Su') // Sunday is 0 and is rendered last
    expect(wd()).toEqual(['Mo', 'Fr', 'Su'])
    tap('.ob-day', '5')
    walkTo('Almost there')
    void cont()
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).profile).toMatchObject({ daysPerWeek: 5, preferredDays: [0, 1, 5] })
  })

  // #620: Mon/Wed/Fri is the pre-selection for three. Left standing under a count of four, it
  // saved a profile asking for four days that preferred three nobody had picked.
  it('the pre-selected days follow the count while nobody has picked their own', () => {
    void mount()
    walkTo('Schedule')
    const wd = () =>
      all('.ob-wd')
        .filter((b) => b.classList.contains('on'))
        .map((b) => b.textContent)
    tap('.ob-day', '4')
    expect(wd()).toEqual(['Mo', 'Tu', 'Th', 'Fr'])
    tap('.ob-day', '2')
    expect(wd()).toEqual(['Mo', 'Th'])
    tap('.ob-day', '4')
    walkTo('Almost there')
    void cont()
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).profile).toMatchObject({ daysPerWeek: 4, preferredDays: [1, 2, 4, 5] })
  })

  it('days picked by hand stay put when the count changes, even fewer than the count', () => {
    void mount()
    walkTo('Schedule')
    const wd = () =>
      all('.ob-wd')
        .filter((b) => b.classList.contains('on'))
        .map((b) => b.textContent)
    tap('.ob-wd', 'Fr')
    tap('.ob-day', '4')
    expect(wd()).toEqual(['Mo', 'We'])
    walkTo('Almost there')
    void cont()
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).profile).toMatchObject({ daysPerWeek: 4, preferredDays: [1, 3] })
  })

  it('equipment chips toggle and reach the profile', () => {
    void mount()
    walkTo('Equipment')
    const chips = all('.ob-chips .chip')
    expect(chips.length).toBeGreaterThan(2)
    void interact(() => chips[0].click())
    void interact(() => chips[2].click())
    void interact(() => chips[0].click())
    walkTo('Almost there')
    void cont()
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).profile).equipment).toEqual([chips[2].textContent])
  })

  it('the quick length chips and the two wheels write the same field', () => {
    void mount()
    walkTo('Session length')
    tap('.ob-quick .chip', '90')
    const [hours, minutes] = all('.dw .dw-col')
    expect(hours.getAttribute('aria-valuenow')).toBe('1')
    expect(minutes.getAttribute('aria-valuenow')).toBe('6')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.dw-read')).textContent).toBe('1:30')
    spin(hours, 'ArrowUp')
    expect(host.querySelector<HTMLElement>('.ob-quick .chip.on')).toBe(null)
    walkTo('Almost there')
    void cont()
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).profile).sessionMin).toBe(150)
  })

  // Full QA 146: the chips are capitalised by default (.chip), so they read "30 Min" in English.
  it('keeps the unit of the quick length chips in lower case', () => {
    void mount()
    walkTo('Session length')
    for (const chip of all('.ob-quick .chip')) expect(chip.className).toContain('nocap')
  })

  it('the free-text screens land in the profile as typed', () => {
    void mount()
    walkTo('Limits')
    typeIn(host.querySelector<HTMLTextAreaElement>('.ob-field textarea'), 'dodgy left shoulder')
    void cont()
    const [likes, dislikes, notes] = all('.ob-field textarea')
    typeIn(likes, 'deadlifts')
    typeIn(dislikes, 'lunges')
    typeIn(notes, 'arms by spring')
    void cont()
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).profile).toMatchObject({
      limitations: 'dodgy left shoulder',
      likes: 'deadlifts',
      dislikes: 'lunges',
      notes: 'arms by spring',
    })
  })
})

describe('CoachIntake — building the plan', () => {
  it('saves the answers, opens the thread with one intake line, and asks for a plan', async () => {
    void mount()
    walkTo('Almost there')
    let resolve: (value: { job: DemoJob }|PostCoachPlan202|PromiseLike<{ job: DemoJob }|PostCoachPlan202>) => void
    vi.mocked(requestPlan).mockReturnValue(
      new Promise((r) => {
        resolve = r
      }),
    )
    void cont()

    expect(requestPlan).toHaveBeenCalledTimes(1)
    const sent = vi.mocked(requestPlan).mock.calls[0][0]
    expect(sent).toMatchObject({ goal: 'muscle', experience: 'regular', daysPerWeek: 3, sessionMin: 60 })
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).profile).toEqual(sent)
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).chat).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat)[0]).toMatchObject({ role: 'user', kind: 'intake' })
    expect(requiredTestValue(footBtn()).disabled).toBe(true) // no second request while one is in flight
    expect(mocks.nav).not.toHaveBeenCalled()

    await interactAsync(async () => {
      resolve({})
      await Promise.resolve()
    })
    expect(mocks.nav).toHaveBeenCalledWith('/coach', { replace: true })
  })

  it('a failed request keeps the answers, says why, and lets you press it again without a second intake line', async () => {
    vi.mocked(requestPlan).mockRejectedValueOnce(new Error('The Coach is already thinking about your training.'))
    void mount()
    walkTo('Almost there')
    void cont()
    await settle()

    expect(mocks.toast).toHaveBeenCalledWith('The Coach is already thinking about your training.')
    expect(mocks.nav).not.toHaveBeenCalled()
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).profile).goal).toBe('muscle') // the answers are already saved
    expect(requiredTestValue(footBtn()).disabled).toBe(false)

    void cont()
    await settle()
    expect(requestPlan).toHaveBeenCalledTimes(2)
    // One intake line however many times the button is pressed. The rule in finish() used to
    // be guarded by `editing`, so a first-time retry opened the thread with the questionnaire twice.
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).chat).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat)[0]).toMatchObject({ role: 'user', kind: 'intake' })
  })

  // The server's refusal is English; the class beside it picks the app's own, translated line.
  it("a refusal the server names a class for says the app's line for it, not the server's English", async () => {
    vi.mocked(requestPlan).mockRejectedValueOnce(
      Object.assign(new Error('the Coach is already thinking about your training'), {
        status: 409,
        data: { error: 'the Coach is already thinking about your training', code: 'busy' },
      }),
    )
    void mount()
    walkTo('Almost there')
    void cont()
    await settle()
    expect(mocks.toast).toHaveBeenCalledWith('the app’s busy line')
  })

  it('falls back to a generic message when the failure carries none', async () => {
    vi.mocked(requestPlan).mockRejectedValueOnce(new Error())
    void mount()
    walkTo('Almost there')
    void cont()
    await settle()
    expect(mocks.toast).toHaveBeenCalledWith('Could not ask the Coach')
  })

  // The screen itself only offers 1–7, but a profile carried in from an import, an older
  // build or another device can hold anything, and the editor saves it straight back.
  const savingDayCount = (n: number|null) => {
    mocks.search = 'edit=1'
    requiredTestValue(mocks.S).coach = {
      consent: null,
      chat: [{ id: 'c1', role: 'user', kind: 'intake', at: 1 }],
      profile: {
        goal: 'strength',
        experience: 'new',
        daysPerWeek: n ?? undefined,
        preferredDays: [1],
        sessionMin: 60,
        equipment: [],
      },
    }
    void mount()
    walkTo('Almost there')
    void cont()
    return requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).profile).daysPerWeek
  }
  it('clamps a prefilled day count down to the seven a week can hold', () => expect(savingDayCount(99)).toBe(7))
  it('clamps a negative day count up to one', () => expect(savingDayCount(-2)).toBe(1))
  // Nought is an answer, not a missing one: it goes through the clamp like -2 does. It used to
  // fall through `|| 3` and save as three while -1 saved as one.
  it('clamps a zero day count up to one, like any other count below the floor', () => expect(savingDayCount(0)).toBe(1))
  it('reads a missing day count as "not answered" and saves the default three', () =>
    expect(savingDayCount(null)).toBe(3))
})

describe('CoachIntake — the editor behind ?edit=1', () => {
  const editing = (profile: { goal: string; experience: string; daysPerWeek: number; preferredDays: number[]; sessionMin: number; equipment: string[]; limitations: string; likes: string; dislikes: string; notes: string }, chat: import('../lib/domain-types.ts').CoachChatLine[] = [{ id: 'c1', role: 'user', kind: 'intake', at: 1 }]) => {
    mocks.search = 'edit=1'
    requiredTestValue(mocks.S).coach = { consent: { agreedAt: '2026-09-01T00:00:00Z', version: CONSENT_VERSION }, profile, chat }
  }
  const PROFILE = {
    goal: 'strength',
    experience: 'returning',
    daysPerWeek: 4,
    preferredDays: [2, 4],
    sessionMin: 45,
    equipment: ['barbell'],
    limitations: 'bad knee',
    likes: 'x',
    dislikes: 'y',
    notes: 'z',
  }

  it('skips consent, prefills every answer, and ends on Save', () => {
    editing(PROFILE)
    void mount()
    expect(eyebrow()).toBe('Your goal')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.ob-choice.on')).textContent).toContain('Get stronger')
    walkTo('Experience')
    expect(requiredTestValue(host.querySelector<HTMLElement>('.ob-choice.on')).textContent).toContain('Coming back after a break')
    walkTo('Schedule')
    expect(requiredTestValue(all('.ob-day').find((b) => b.classList.contains('on'))).textContent).toBe('4')
    expect(
      all('.ob-wd')
        .filter((b) => b.classList.contains('on'))
        .map((b) => b.textContent),
    ).toEqual(['Tu', 'Th'])
    walkTo('Limits')
    expect(requiredTestValue(host.querySelector<HTMLTextAreaElement>('.ob-field textarea')).value).toBe('bad knee')
    walkTo('Almost there')
    expect(requiredTestValue(footBtn()).textContent).toContain('Save')
  })

  it('keeps the saved weekdays when the count changes', () => {
    editing(PROFILE)
    void mount()
    walkTo('Schedule')
    tap('.ob-day', '3')
    expect(
      all('.ob-wd')
        .filter((b) => b.classList.contains('on'))
        .map((b) => b.textContent),
    ).toEqual(['Tu', 'Th'])
  })

  it('skips consent even when none was ever given — the editor is not a second opt-in', () => {
    editing(PROFILE, [])
    ;requiredTestValue(requiredTestValue(mocks.S).coach).consent = null
    void mount()
    expect(eyebrow()).toBe('Your goal')
  })

  it('saves without asking for a plan, and never opens a second conversation', () => {
    editing(PROFILE)
    void mount()
    walkTo('Your goal')
    tap('.ob-choice', 'Endurance')
    walkTo('Almost there')
    void cont()

    expect(requestPlan).not.toHaveBeenCalled()
    expect(mocks.toast).toHaveBeenCalledWith('Saved')
    expect(mocks.nav).toHaveBeenCalledWith('/coach')
    expect(mocks.nav).not.toHaveBeenCalledWith('/coach', { replace: true })
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).profile).goal).toBe('endurance')
    expect(requiredTestValue(requiredTestValue(mocks.S).coach).chat).toHaveLength(1)
  })

  it('still opens the thread when an edit is the first thing that ever happened', () => {
    editing(PROFILE, [{ id: 'c9', role: 'coach', kind: 'text', text: 'hi', at: 1 }])
    void mount()
    walkTo('Almost there')
    void cont()
    expect(requiredTestValue(requiredTestValue(requiredTestValue(mocks.S).coach).chat).map((m) => m.kind)).toEqual(['text', 'intake'])
  })
})
