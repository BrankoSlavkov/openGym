import { mediaQueryFixture } from '../browser.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The monthly challenges on Home and Stats (components/Challenges.jsx, lib/challenges.js).
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, type Container } from 'react-dom/client'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { ChallengesCard, ChallengesStatsCard } from './Challenges.tsx'
import { monthKeyOf, shiftMonth } from '../lib/challenges.ts'
import { searchSettings } from '../views/settings-pages.ts'
import { $ } from '../test-dom.test-util.ts'

const clone = (v: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(v))
// Mid-month, so the "new month" line stays out of it unless a test wants it.
const NOW = new Date(2026, 10, 15, 12)
const KEY = monthKeyOf(NOW)
const pad = (n: string|number|undefined) => String(n).padStart(2, '0')
const wo = (day: number, id = '0025') => ({
  id: 'w' + day + id,
  d: `${KEY}-${pad(day)}`,
  start: new Date(2026, 10, day, 18).getTime(),
  end: new Date(2026, 10, day, 19).getTime(),
  entries: [{ id, sets: [{ w: 60, r: 10, done: true }] }],
})
const PICKED = [
  { id: 'workouts', n: 3 },
  { id: 'newex', n: 3 },
  { id: 'muscles', n: 6 },
]

let root: import('react-dom/client').Root,
  host: HTMLElementTagNameMap['div'],
  matches = false
function Home() {
  const S = useStore((s) => s.S)
  return <ChallengesCard S={S} now={NOW} />
}
function Stats() {
  const S = useStore((s) => s.S)
  return <ChallengesStatsCard S={S} now={NOW} />
}
const render = (C: () => React.JSX.Element = Home) => {
  void act(() => root.render(<C />))
  return host
}
const setS = (patch: Partial<ProfileState>) => useStore.setState({ S: { ...useStore.getState().S, ...patch } })
const S = () => useStore.getState().S

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  matches = false
  globalThis["matchMedia"] = () => mediaQueryFixture(matches)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  const s = clone(DEF)
  Object.assign(s, { unit: 'kg', workouts: [wo(2), wo(4)], routines: [], week: {}, dayPlan: {} })
  useStore.setState({ S: s, user: null, tourSandbox: false })
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  Reflect.deleteProperty(globalThis, 'matchMedia')
})

describe('Home card', () => {
  it('shows the month’s three with a bar each and keeps the picks', () => {
    const el = render()
    expect(el.querySelector<HTMLElement>('[data-challenges]')).toBeTruthy()
    expect(el.querySelectorAll<HTMLElement>('.ch-row')).toHaveLength(3)
    expect(el.querySelectorAll<HTMLElement>('[role="progressbar"]')).toHaveLength(3)
    expect(el.textContent).toContain('This month’s challenges')
    expect(requiredTestValue(S().challenges)[KEY].picked).toHaveLength(3)
  })

  it('updates after a workout and celebrates a challenge done, once', () => {
    setS({ challenges: { [KEY]: { picked: PICKED, done: [], at: 1 } } })
    const el = render()
    const row = () => el.querySelector<HTMLElement>('[data-challenge="workouts"]')
    expect(requiredTestValue(row()).textContent).toContain('2 / 3')
    expect(el.querySelector<HTMLElement>('.streak-party')).toBeNull()
    act(() => {
      useStore.getState().update((s) => {
        s.workouts.push(wo(9))
      })
    })
    expect(requiredTestValue(row()).textContent).toContain('3 / 3')
    expect(requiredTestValue(row()).classList.contains('done')).toBe(true)
    expect(requiredTestValue(S().challenges)[KEY].done).toEqual(['workouts'])
    const party = el.querySelector<HTMLElement>('.streak-party')
    expect(requiredTestValue(party).textContent).toContain('Challenge done: 3 workouts this month. New badge!')
    expect(requiredTestValue(party).classList.contains('still')).toBe(false)
    // the month's first badge is bronze, and the burst flies
    expect(requiredTestValue(party).querySelector<HTMLElement>('.medal-bronze')).toBeTruthy()
    expect(requiredTestValue(party).querySelectorAll<HTMLElement>('.burst i').length).toBeGreaterThan(6)
    // the bar carries its true ratio, done in full
    expect(requiredTestValue(requiredTestValue(row()).querySelector<HTMLElement>('.pbar i')).style.getPropertyValue('--p')).toBe('1')
    expect(requiredTestValue(row()).querySelector<HTMLElement>('.ch-ok')).toBeTruthy()
    void act(() => requiredTestValue(party).click())
    expect(el.querySelector<HTMLElement>('.streak-party')).toBeNull()
  })

  it('says gold when all three are done, and keeps still with reduced motion', () => {
    matches = true
    setS({
      challenges: {
        [KEY]: {
          picked: [
            { id: 'workouts', n: 3 },
            { id: 'weeks', n: 1 },
            { id: 'newex', n: 1 },
          ],
          done: ['weeks', 'newex'],
          at: 1,
        },
      },
    })
    const el = render()
    act(() => {
      useStore.getState().update((s) => {
        s.workouts.push(wo(9))
      })
    })
    const party = el.querySelector<HTMLElement>('.streak-party')
    expect(requiredTestValue(party).textContent).toContain('All three done. Gold month!')
    expect(requiredTestValue(party).classList.contains('still')).toBe(true)
    expect(requiredTestValue(party).querySelector<HTMLElement>('.sparks')).toBeNull()
    expect(el.textContent).toContain('Gold month. Take a bow.')
  })

  it('folds to a line, and the × hides it until next month', () => {
    const el = render()
    void act(() => $(el, '.card-head-toggle').click())
    expect(S().challengesFold).toBe(true)
    expect(el.querySelector<HTMLElement>('.ch-list')).toBeNull()
    expect(el.querySelectorAll<HTMLElement>('.ch-mini span')).toHaveLength(3)
    void act(() => $(el, 'button[aria-label="Hide until next month"]').click())
    expect(S().challengesHidden).toBe(KEY)
    expect(el.querySelector<HTMLElement>('[data-challenges]')).toBeNull()
    setS({ challengesHidden: shiftMonth(KEY, -1) })
    expect(render().querySelector<HTMLElement>('[data-challenges]')).toBeTruthy()
  })

  it('is not there when switched off, or before the first workout', () => {
    setS({ monthlyChallenges: false })
    expect(render().querySelector<HTMLElement>('[data-challenges]')).toBeNull()
    expect(S().challenges).toBeUndefined()
    setS({ monthlyChallenges: true, workouts: [] })
    expect(render().querySelector<HTMLElement>('[data-challenges]')).toBeNull()
  })

  it('writes nothing during the app tour', () => {
    useStore.setState({ tourSandbox: true })
    render()
    expect(S().challenges).toBeUndefined()
  })

  it('lets last month’s challenge end quietly, and says new month in the first days', () => {
    const prev = shiftMonth(KEY, -1)
    setS({ challenges: { [prev]: { picked: PICKED, done: [], at: 1 } } })
    const early = new Date(2026, 10, 2, 9)
    function Early() {
      const st = useStore((s) => s.S)
      return <ChallengesCard S={st} now={early} />
    }
    const el = render(Early)
    expect(el.textContent).toContain('New month, new challenges.')
    expect(el.textContent).not.toMatch(/missed|failed/i)
  })

  it('is found in Settings search', () => {
    expect(searchSettings('challenge', {}).map((r) => r.title)).toContain('Monthly challenges')
  })
})

// On Stats the card is folded to one line (stats redesign); a tap opens the rows and the shelf.
const unfold = (el: HTMLDivElement) => {
  const fold = el.querySelector<HTMLElement>('.card-fold')
  if (requiredTestValue(fold).getAttribute('aria-expanded') !== 'true') void act(() => requiredTestValue(fold).click())
  return el
}

describe('Stats', () => {
  it('folds to the month and how many are done, and opens on a tap', () => {
    setS({ challenges: { [KEY]: { picked: PICKED, done: [], at: 1 } } })
    const el = render(Stats)
    const fold = el.querySelector<HTMLElement>('.card-fold')
    expect(requiredTestValue(fold).getAttribute('aria-expanded')).toBe('false')
    expect(requiredTestValue(fold).textContent).toMatch(/^Challenges.+0 of 3/)
    expect(el.querySelectorAll<HTMLElement>('.ch-row')).toHaveLength(0)
    unfold(el)
    expect(requiredTestValue(fold).getAttribute('aria-expanded')).toBe('true')
    expect(el.querySelectorAll<HTMLElement>('.ch-row').length).toBeGreaterThan(0)
  })

  it('shows this month and the trophy shelf, gold months crowned', () => {
    setS({
      challenges: {
        [KEY]: { picked: PICKED, done: [], at: 1 },
        '2026-10': { picked: PICKED, done: ['workouts', 'newex', 'muscles'], at: 1 },
        '2026-09': { picked: PICKED, done: ['newex'], at: 1 },
      },
    })
    const el = unfold(render(Stats))
    expect(el.querySelector<HTMLElement>('[data-challenge-shelf]')).toBeTruthy()
    const months = el.querySelectorAll<HTMLElement>('.ch-month')
    expect(months).toHaveLength(2)
    expect(months[0].classList.contains('gold')).toBe(true)
    expect(months[0].getAttribute('aria-label')).toMatch(/^Gold month: .*3 of 3 challenges$/)
    // a medal per challenge done, bronze first, and an empty slot for each still open
    expect(months[1].querySelectorAll<HTMLElement>('.ch-medals > .got')).toHaveLength(1)
    expect(requiredTestValue(months[1].querySelector<HTMLElement>('.ch-medals > .got')).classList.contains('medal-bronze')).toBe(true)
    expect(months[1].querySelectorAll<HTMLElement>('.ch-medals > .ch-slot')).toHaveLength(2)
    expect(months[0].querySelectorAll<HTMLElement>('.ch-medals > .medal-gold')).toHaveLength(3)
    expect(months[0].querySelector<HTMLElement>('.ch-crown')).toBeTruthy()
  })

  it('keeps the shelf when switched off, says what it is for when empty', () => {
    setS({ monthlyChallenges: false, challenges: { '2026-10': { picked: PICKED, done: ['newex'], at: 1 } } })
    let el = unfold(render(Stats))
    expect(el.querySelectorAll<HTMLElement>('.ch-row')).toHaveLength(0)
    expect(el.querySelectorAll<HTMLElement>('.ch-month')).toHaveLength(1)
    setS({ monthlyChallenges: true, challenges: undefined })
    el = unfold(render(Stats))
    expect(el.textContent).toContain('Every challenge you finish puts a badge here')
    expect(el.querySelectorAll<HTMLElement>('.ch-shelf-empty .medal-locked')).toHaveLength(3)
  })
})
