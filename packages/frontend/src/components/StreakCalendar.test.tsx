import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The streak explained in the calendar (components/StreakCalendar.jsx in sheets.tsx Calendar):
// a mark per week, the frozen week washed, a tapped week's reason, the how-to once. And your own
// flame and freeze (components/StreakIconPicker.jsx) replacing the defaults everywhere.
import appCss from 'virtual:opengym-selector-css'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { calendarSheet } from '../sheets.tsx'
import { isoOf, todayISO, weekKey } from '../lib/format.ts'
import { StreakFlame, Freezes } from './Streak.tsx'
import { StreakIconPicker } from './StreakIconPicker.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const clone = (v: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(v))
const mounted: TestRoot[] = []
const mount = (node: React.ReactNode) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
const renderTop = () => {
  const sh = useUI.getState().sheets.at(-1)
  return mount(requiredTestValue(sh).render(() => useUI.getState().closeSheet(requiredTestValue(sh).id)))
}
const plus = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return isoOf(d)
}

// This week open, last week frozen, the four weeks before trained (they earned the freeze).
const thisWeek = weekKey(todayISO(), 1)
const seeded = () => ({
  ...clone(DEF),
  weekStart: 1,
  workouts: [2, 3, 4, 5].map((k, i) => ({
    id: 'w' + i,
    d: plus(thisWeek, -7 * k + 1),
    start: 1,
    end: 2,
    name: 'Push',
    entries: [],
  })),
})

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState({ S: seeded(), user: null, tourSandbox: false })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('the calendar explains the streak', () => {
  it('marks every week, washes the frozen one and says why when tapped', () => {
    calendarSheet(plus(thisWeek, -7))
    const el = renderTop()
    expect(el.querySelector<HTMLElement>('.cal-grid.with-wk')).toBeTruthy()
    expect($(el, '[data-streak-sum]').textContent).toContain('4 week streak')
    expect($(el, '[data-streak-sum]').textContent).toContain('Weeks in a row with at least one workout.')
    const frozen = el.querySelector<HTMLElement>(`.cal-wk[data-wk="${plus(thisWeek, -7)}"]`)
    expect(requiredTestValue(frozen).classList.contains('is-frozen')).toBe(true)
    expect(requiredTestValue(frozen).getAttribute('aria-label')).toMatch(/Frozen$/)
    expect(el.querySelectorAll<HTMLElement>('.cal-d.wk-frozen').length).toBeGreaterThan(0)
    expect($(el, '[data-wk-note]').textContent).toMatch(/Tap a week's mark/)
    void interact(() => requiredTestValue(frozen).click())
    expect(requiredTestValue(frozen).getAttribute('aria-pressed')).toBe('true')
    expect($(el, '[data-wk-note]').textContent).toMatch(/a freeze covered it/)
    const open = el.querySelector<HTMLElement>(`.cal-wk[data-wk="${thisWeek}"]`)
    if (open) {
      void interact(() => open.click())
      expect($(el, '[data-wk-note]').textContent).toMatch(/Still open/)
    }
    expect($(el, '[data-wk-legend]').textContent).toMatch(/Counted.*Frozen.*Missed.*Still open/)
  })

  it('shows the how-to until Got it, remembered in the synced state, and on demand after', () => {
    calendarSheet()
    let el = renderTop()
    const how = el.querySelector<HTMLElement>('[data-streak-howto]')
    expect(requiredTestValue(how).textContent).toMatch(/Every 4th week you train earns a freeze/)
    interact(() => $<HTMLButtonElement>(requiredTestValue(how), 'button').click())
    expect(useStore.getState().S.streakHelpSeen).toBe(true)
    expect(el.querySelector<HTMLElement>('[data-streak-howto]')).toBe(null)
    interact(() => {
      mounted.splice(0).forEach((r) => r.unmount())
    })
    useUI.setState({ sheets: [] })
    calendarSheet()
    el = renderTop()
    expect(el.querySelector<HTMLElement>('[data-streak-howto]')).toBe(null)
    void interact(() => $(el, '.streak-sum-i').click())
    expect(el.querySelector<HTMLElement>('[data-streak-howto]')).toBeTruthy()
    useUI.setState({ sheets: [] })
    calendarSheet(undefined, { help: true })
    expect(renderTop().querySelector<HTMLElement>('[data-streak-howto]')).toBeTruthy()
  })

  it('leaves the plain calendar alone with Motivation off', () => {
    useStore.getState().update((s) => {
      s.modules = { ...(s.modules || {}), motivation: false }
    })
    calendarSheet()
    const el = renderTop()
    expect(el.querySelector<HTMLElement>('.cal-grid.with-wk')).toBe(null)
    expect(el.querySelector<HTMLElement>('.cal-wk')).toBe(null)
  })
})

describe('missed and moved planned days', () => {
  // Two weeks back: Push planned Mon and Wed, trained Mon, Wed missed; Thu was moved Push, trained.
  const mon = plus(thisWeek, -14)
  const planState = () => ({
    ...seeded(),
    routines: [{ id: 'r1', name: 'Push', ex: [] }],
    week: { 1: ['r1'], 3: ['r1'] },
    dayPlan: { [plus(mon, 3)]: 'r1' },
    workouts: [
      ...seeded().workouts,
      { id: 'p1', d: mon, start: 1, end: 2, name: 'Push', routineId: 'r1', entries: [] },
      { id: 'p2', d: plus(mon, 3), start: 3, end: 4, name: 'Push', routineId: 'r1', entries: [] },
    ],
  })

  it('a planned day gone by is a hollow dot, and says the week still counts', () => {
    useStore.setState({ S: planState() })
    calendarSheet(mon)
    const el = renderTop()
    const wed = [...el.querySelectorAll<HTMLElement>('.cal-d')].find(
      (b) => b.querySelector('span')?.textContent === String(Number(plus(mon, 2).slice(8))),
    )
    expect(requiredTestValue(wed).classList.contains('missed')).toBe(true)
    expect($(requiredTestValue(wed), 'i').className).toBe('miss')
    expect(requiredTestValue(wed).getAttribute('aria-label')).toMatch(/Missed plan$/)
    expect($(el, '.cal-legend').textContent).toContain('Missed plan')
    void interact(() => requiredTestValue(wed).click())
    // It stays on the calendar: the line explains, and opens the day on request.
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(requiredTestValue(wed).getAttribute('aria-pressed')).toBe('true')
    expect($(el, '[data-wk-note]').textContent).toMatch(/Planned, not trained\. No harm done/)
    void interact(() => $(el, '.wk-note-a').click())
    expect(useUI.getState().sheets.length).toBeGreaterThan(0)
  })

  it('a moved day that was trained keeps an orange hint, the others plain', () => {
    useStore.setState({ S: planState() })
    calendarSheet(mon)
    const el = renderTop()
    const thu = [...el.querySelectorAll<HTMLElement>('.cal-d.has')].find(
      (b) => b.querySelector('span')?.textContent === String(Number(plus(mon, 3).slice(8))),
    )
    expect($(requiredTestValue(thu), 'i').className).toBe('done moved')
    expect(el.querySelectorAll<HTMLElement>('.cal-d i.done:not(.moved)').length).toBeGreaterThan(0)
    const css = appCss
    expect(css).toMatch(/\.cal-d i\.miss[^{]*\{[^}]*box-shadow/)
    expect(css).toMatch(/\.cal-d i\.moved\{outline/)
  })
})

describe('your own flame and freeze', () => {
  it('replaces the drawn flame and the snowflake, and Reset brings them back', () => {
    const el = mount(
      <>
        <StreakFlame />
        <Freezes n={1} />
      </>,
    )
    expect(el.querySelector<HTMLElement>('svg.flame')).toBeTruthy()
    interact(() =>
      useStore.getState().update((s) => {
        s.flameIcon = { k: 'icon', v: 'bolt', c: '#ffc93c' }
        s.freezeIcon = { k: 'emoji', v: '🧊', c: '#88ccee' }
      }),
    )
    expect(el.querySelector<HTMLElement>('svg.flame')).toBe(null)
    expect(el.querySelector('.flame-own [data-icon="bolt"]')).toBeTruthy()
    expect($(el, '.frz.on .frz-own .own-e').textContent).toBe('🧊')
    // A freeze still to earn stays the plain outline.
    expect(el.querySelector('.frz:not(.on) [data-icon="snowflake"]')).toBeTruthy()
    interact(() =>
      useStore.getState().update((s) => {
        delete s.flameIcon
        delete s.freezeIcon
      }),
    )
    expect(el.querySelector<HTMLElement>('svg.flame')).toBeTruthy()
  })

  it('the picker stores an icon, an emoji with its colour, and resets', () => {
    const el = mount(<StreakIconPicker kind="flame" close={() => {}} />)
    const heart = el.querySelector<HTMLElement>('.sip-grid [aria-label="Heart"]')
    void interact(() => requiredTestValue(heart).click())
    expect(useStore.getState().S.flameIcon).toEqual({ k: 'icon', v: 'heart', c: '#ff375f' })
    expect(requiredTestValue(heart).getAttribute('aria-checked')).toBe('true')
    const input = el.querySelector<HTMLElement>('.sip-input')
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    interact(() => {
      requiredTestValue(set).call(input, 'nope')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(el.querySelector<HTMLElement>('.sip-bad')).toBeTruthy()
    expect(requiredTestValue(useStore.getState().S.flameIcon).v).toBe('heart')
    interact(() => {
      requiredTestValue(set).call(input, '🌶️')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    const v = useStore.getState().S.flameIcon
    expect(requiredTestValue(v).k).toBe('emoji')
    expect(requiredTestValue(v).v).toBe('🌶️')
    expect(requiredTestValue(v).c).toMatch(/^#[0-9a-f]{6}$/)
    interact(() => requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Reset to default')).click())
    expect(useStore.getState().S.flameIcon).toBeUndefined()
  })
})
