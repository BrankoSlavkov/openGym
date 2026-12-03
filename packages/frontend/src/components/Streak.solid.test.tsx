/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// The week streak's pieces (components/Streak.jsx): the drawn flame, the freezes, the tiered
// medals, the Stats card with its next-badge bar, and Home's party with its burst and buzz.
import type { JSX } from '@solidjs/web'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { StreakFlame, Freezes, Medal } from './Streak.solid.tsx'
import { PinnedBadges } from './ProfileBadges.solid.tsx'
import { StreakCard } from './StreakCard.solid.tsx'
import { StreakParty } from './StreakParty.solid.tsx'
import { streakInfo } from '../lib/streak.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot,
  host: HTMLElementTagNameMap['div'],
  matches = false
const render = (node: () => JSX.Element) => {
  interact(() => root.render(node))
  return host
}
const info = (over: Partial<ReturnType<typeof streakInfo>> = {}): ReturnType<typeof streakInfo> => ({
  excused: [],
  excuseCap: 4,
  excuseLeft: 4,
  rule: 'generous',
  max: 2,
  current: 13,
  best: 13,
  freezes: 1,
  frozen: [],
  thisWeekDone: true,
  badges: [4, 12],
  next: 26,
  toNextFreeze: 3,
  weekKey: '2026-10-26',
  ...over,
})

beforeEach(() => {
  matches = false
  vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {}, removeEventListener() {} }))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  useStore.setState({ S: structuredClone(DEF), user: null, tourSandbox: false })
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'vibrate')
})

describe('flame', () => {
  it('is drawn with its own gradients, unique per flame, and grey when out', () => {
    const el = render(() => (
      <>
        <StreakFlame />
        <StreakFlame lit={false} />
      </>
    ))
    const [a, b] = el.querySelectorAll<HTMLElement>('svg.flame')
    expect(a.classList.contains('lit')).toBe(true)
    expect(b.classList.contains('out')).toBe(true)
    expect(a.getAttribute('aria-hidden')).toBe('true')
    const ids = [...el.querySelectorAll<HTMLElement>('linearGradient')].map((g) => g.id)
    expect(new Set(ids).size).toBe(4)
    expect($<SVGPathElement>(a, 'path').getAttribute('fill')).toBe(`url(#${ids[0]})`)
  })
})

describe('freezes and medals', () => {
  it('fills the banked freezes and says the count', () => {
    const el = render(() => <Freezes n={1} />)
    expect($(el, '.streak-freezes').getAttribute('aria-label')).toBe('Streak freezes: 1 of 2')
    expect([...el.querySelectorAll<HTMLElement>('.frz')].map((f) => f.classList.contains('on'))).toEqual([true, false])
  })

  // Moved from Glyph.test.tsx with the React Streak.tsx (D4).
  it('the streak flame, the medals and the freezes have their emoji beside the drawing', () => {
    const emoji = (node: () => JSX.Element) => {
      const el = render(node)
      return [...el.querySelectorAll<HTMLElement>('.glyph-e')].map((e) => e.textContent)
    }
    expect(emoji(() => <StreakFlame />)).toEqual(['🔥'])
    expect(emoji(() => <StreakFlame lit={false} />)).toEqual([])
    expect(emoji(() => <Medal tier="gold" />)).toEqual(['🥇'])
    expect(emoji(() => <Medal tier="locked" />)).toEqual([])
    expect(emoji(() => <Freezes n={1} />)).toHaveLength(1)
  })

  it('draws a medal per tier', () => {
    const el = render(() => <Medal tier="silver" />)
    expect($<SVGSVGElement>(el, 'svg.medal').classList.contains('medal-silver')).toBe(true)
  })
})

it('shows only earned pinned badges and updates when a pin is removed', () => {
  useStore.getState().update((s) => {
    s.challenges = {
      '2026-10': { picked: [{ id: 'workouts', n: 3 }], done: ['workouts'], at: 1 },
    }
    s.profileBadges = ['streak-12', 'month-2026-10']
  })
  const el = render(() => <PinnedBadges />)
  const pins = $(el, '.pinned-badges')
  expect(pins.getAttribute('aria-label')).toMatch(/^Pinned badges: .*Oct/)
  expect(pins.getAttribute('aria-label')).not.toContain('12 week streak')
  expect(pins.children).toHaveLength(1)
  interact(() =>
    useStore.getState().update((s) => {
      s.profileBadges = []
    }),
  )
  expect(el.querySelector('.pinned-badges')).toBeNull()
})

describe('Stats card', () => {
  it('shows tiered medals for the badges reached, locks the rest, and the bar to the next', () => {
    const el = render(() => <StreakCard info={info()} />)
    const badges = el.querySelectorAll<HTMLElement>('.streak-badge')
    expect(badges).toHaveLength(5)
    expect(badges[0].querySelector<HTMLElement>('.medal-bronze')).toBeTruthy()
    expect(badges[1].querySelector<HTMLElement>('.medal-silver')).toBeTruthy()
    expect(badges[2].querySelector<HTMLElement>('.medal-locked')).toBeTruthy()
    expect(badges[2].querySelector<HTMLElement>('[data-icon="lock"]')).toBeTruthy()
    expect(badges[2].getAttribute('aria-label')).toBe('26 weeks: not yet')
    const bar = el.querySelector<HTMLElement>('[role="progressbar"]')
    expect(requiredTestValue(bar).getAttribute('aria-valuenow')).toBe('13')
    expect(requiredTestValue(bar).getAttribute('aria-valuemax')).toBe('26')
    expect($(requiredTestValue(bar), 'i').style.getPropertyValue('--p')).toBe('0.5')
    expect(el.textContent).toContain('13 / 26')
    expect(el.textContent).toContain('Next badge at 26 weeks.')
    expect(el.textContent).toContain('3 more weeks with a workout earn a freeze.')
  })

  it('has no bar once every badge is collected', () => {
    const el = render(() => (
      <StreakCard
        info={info({ current: 110, best: 110, badges: [4, 12, 26, 52, 104], next: null, freezes: 2, toNextFreeze: 0 })}
      />
    ))
    expect(el.querySelector<HTMLElement>('[role="progressbar"]')).toBeNull()
    expect(el.querySelectorAll<HTMLElement>('.streak-badge .medal-legend')).toHaveLength(1)
    expect(el.textContent).toContain('Every badge collected. Legend.')
  })
})

// Discord, dimarei (iOS, 1.4.4): "it was 6 weeks, now it says 11, and there is a gap in September".
// Five weeks before the gap earned a freeze, the freeze covered the gap, and the six after it made
// 11: the rule working. What was missing is the card saying so; now it names the week.
describe('a streak that ran through a gap', () => {
  const day = (iso: string, n: number) => {
    const d = new Date(iso + 'T12:00:00')
    d.setDate(d.getDate() + n)
    return d.toISOString().slice(0, 10)
  }
  // Mondays from 2026-08-17: weeks 0..4 trained, week 5 (14 Sep) missed, weeks 6..11 trained.
  const workouts = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11].map((k) => ({ d: day('2026-08-18', 7 * k), entries: [] }))
  const S = { workouts, weekStart: 1 }

  it('counts 11 with the missed week frozen, and 6 without the freeze', () => {
    const got = streakInfo(S, '2026-11-03')
    expect(got.current).toBe(11)
    expect(got.frozen).toEqual(['2026-09-21'])
    // A second missed week in a row has no freeze left: the streak starts over at the run after it.
    const twoGaps = { ...S, workouts: workouts.filter((w) => w.d !== day('2026-08-18', 7 * 6)) }
    expect(streakInfo(twoGaps, '2026-11-03').current).toBe(5)
  })

  it('the Stats card names the week the freeze covered', () => {
    const el = render(() => <StreakCard info={streakInfo(S, '2026-11-03')} />)
    const line = el.querySelector<HTMLElement>('[data-streak-frozen]')
    expect(line).toBeTruthy()
    expect(requiredTestValue(requiredTestValue(line).lastElementChild).textContent).toMatch(
      /^A freeze covered the week of .*21.*, so the streak kept going\.$/,
    )
    expect(requiredTestValue(line).querySelector<HTMLElement>('[data-icon="snowflake"]')).toBeTruthy()
  })

  it('says nothing when no freeze was used', () => {
    const el = render(() => <StreakCard info={info()} />)
    expect(el.querySelector<HTMLElement>('[data-streak-frozen]')).toBeNull()
  })
})

describe('Home party', () => {
  const Party = (props: { inf: ReturnType<typeof streakInfo> }) => {
    const S = useStore.select((s) => s.S)
    return <StreakParty S={S()} info={props.inf} tally={{ done: 2, planned: 0 }} />
  }

  it('celebrates the top badge once, with its tier, a burst and one buzz', () => {
    const buzz = vi.fn(() => true)
    Object.defineProperty(navigator, 'vibrate', { value: buzz, configurable: true, writable: true })
    const el = render(() => <Party inf={info()} />)
    const party = el.querySelector<HTMLElement>('.streak-party')
    expect(requiredTestValue(party).textContent).toContain('12 weeks in a row. New badge!')
    // announced from a live region around it, and still a button
    expect(requiredTestValue(requiredTestValue(party).parentElement).getAttribute('role')).toBe('status')
    expect(requiredTestValue(party).getAttribute('role')).toBeNull()
    expect(requiredTestValue(party).querySelector<HTMLElement>('.medal-silver')).toBeTruthy()
    expect(requiredTestValue(party).querySelectorAll<HTMLElement>('.burst i')).toHaveLength(12)
    expect(buzz).toHaveBeenCalledTimes(1)
    expect(useStore.getState().S.streakSeen).toEqual({ badge: 12, wk: '2026-10-26' })
    interact(() => requiredTestValue(party).click())
    expect(el.querySelector<HTMLElement>('.streak-party')).toBeNull()
  })

  it('says a week done with the flame, and stays still with reduced motion', () => {
    matches = true
    useStore.getState().update((s) => {
      s.streakSeen = { badge: 12, wk: null }
    })
    const el = render(() => <Party inf={info()} />)
    const party = el.querySelector<HTMLElement>('.streak-party')
    expect(requiredTestValue(party).textContent).toContain('Week done. The flame lives on.')
    expect(requiredTestValue(party).querySelector<HTMLElement>('svg.flame')).toBeTruthy()
    expect(requiredTestValue(party).classList.contains('still')).toBe(true)
    expect(requiredTestValue(party).querySelector<HTMLElement>('.burst')).toBeNull()
  })

  it('never celebrates in the app tour', () => {
    useStore.setState({ tourSandbox: true })
    expect(render(() => <Party inf={info()} />).querySelector<HTMLElement>('.streak-party')).toBeNull()
  })
})
