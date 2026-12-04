/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Your year in openGym (Solid): the Home card's season, the Stats row, and the stories themselves.
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { useWrappedUI, openWrapped } from '../lib/wrapped-ui.ts'
import { NOW_KEY } from '../lib/wrapped.ts'
import WrappedHomeCard from './WrappedHomeCard.solid.tsx'
import Wrapped from './Wrapped.solid.tsx'
import WrappedLayer from './WrappedLayer.solid.tsx'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { setNav } from '../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'

const clone = (
  v: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(v))
const W = (d: string, hh = '18:00') => {
  const start = new Date(d + 'T' + hh + ':00').getTime()
  return {
    id: d,
    d,
    start,
    end: start + 50 * 60000,
    name: 'Push',
    entries: [
      {
        id: '0025',
        sets: [
          { w: 60, r: 8, done: true },
          { w: 60, r: 8, done: true },
        ],
      },
    ],
    prs: d.endsWith('-10') ? ['0025'] : [],
  }
}
let host: HTMLElementTagNameMap['div'], root: TestRoot
function seed(over = {}) {
  const st = clone(DEF)
  st.workouts = ['2026-02-10', '2026-02-17', '2026-03-10', '2026-04-14', '2026-11-10'].map((d) => W(d))
  st.bodyweight = [
    { d: '2026-02-01', w: 80 },
    { d: '2026-11-01', w: 78 },
  ]
  Object.assign(st, over)
  useStore.setState({ S: st, user: null })
}
const S = () => useStore.getState().S
const render = (view: SolidView) => interact(() => root.render(view))
const button = (text: string) =>
  [...host.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text,
  )

// The share sheet is in the lazy Solid sheets chunk: loaded once, it opens in the same tick.
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  localStorage.clear()
  useUI.setState({ sheets: [] })
  useWrappedUI.setState({ year: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  document.body.innerHTML = ''
})

describe('Home: the December card', () => {
  const Card = () => {
    const S = useStore.select((s) => s.S)
    return <WrappedHomeCard S={S()} />
  }
  it('shows from Dec 1 for a year with workouts, and opens the stories', () => {
    seed()
    localStorage.setItem(NOW_KEY, '2026-11-30')
    render(() => <Card />)
    expect(host.querySelector<HTMLElement>('[data-wrapped-home]')).toBeNull()
    localStorage.setItem(NOW_KEY, '2026-12-01')
    interact(() => root.unmount())
    root = mountRoot(host)
    render(() => <Card />)
    expect(host.textContent).toContain('Your 2026 in RepLedger is ready 🎉')
    interact(() => requiredTestValue(button('Show me my year')).click())
    expect(useWrappedUI.getState().year).toBe(2026)
  })
  it('goes for the year once put away, and stays away', () => {
    seed()
    localStorage.setItem(NOW_KEY, '2027-01-20')
    render(() => <Card />)
    interact(() => requiredTestValue(button('Not now')).click())
    expect(requiredTestValue(S().wrapped).dismissed).toEqual([2026])
    expect(host.querySelector<HTMLElement>('[data-wrapped-home]')).toBeNull()
  })
})

// Stats' Your year rows (one per year with workouts) are tested with the page: Stats.redesign.test.tsx.

describe('the stories', () => {
  it('open as a labelled dialog, step through with buttons and keys, and close with Escape', async () => {
    seed()
    interact(() => openWrapped(2026))
    render(() => <Wrapped />)
    const dialog = host.querySelector('[role="dialog"]')
    expect(requiredTestValue(dialog).getAttribute('aria-label')).toBe('Your 2026 in RepLedger')
    expect(requiredTestValue(S().wrapped).opened).toEqual([2026])
    const group = () => host.querySelector('.wr-card[role="group"]')
    const total = host.querySelectorAll<HTMLElement>('.wr-progress span').length
    expect(total).toBeGreaterThanOrEqual(8)
    expect(requiredTestValue(group()).getAttribute('aria-label')).toBe(`1 of ${total}`)
    expect(requiredTestValue(button('Previous card')).disabled).toBe(true)
    interact(() => requiredTestValue(button('Next card')).click())
    expect(requiredTestValue(group()).getAttribute('aria-label')).toBe(`2 of ${total}`)
    interact(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })))
    expect(requiredTestValue(group()).getAttribute('aria-label')).toBe(`3 of ${total}`)
    interact(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })))
    expect(requiredTestValue(group()).getAttribute('aria-label')).toBe(`2 of ${total}`)
    interact(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(useWrappedUI.getState().year).toBeNull()
  })

  it('ends on the summary with Share my year, and every card can be shared', () => {
    seed()
    interact(() => openWrapped(2026))
    render(() => <Wrapped />)
    const total = host.querySelectorAll<HTMLElement>('.wr-progress span').length
    for (let i = 1; i < total; i++) interact(() => requiredTestValue(button('Next card')).click())
    expect(host.querySelector<HTMLElement>('.wr-summary')).toBeTruthy()
    expect(button('Share my year')).toBeTruthy()
    interact(() => requiredTestValue(button('Share my year')).click())
    expect(useUI.getState().sheets).toHaveLength(1)
    // The glow holds still under the sheet, so the picture draws fast on phones (#1103).
    expect(host.querySelector<HTMLElement>('.wrapped.covered')).toBeTruthy()
  })

  it('leaves body weight out when asked, for good', () => {
    seed()
    interact(() => openWrapped(2026))
    render(() => <Wrapped />)
    for (let i = 0; i < 20 && !host.querySelector<HTMLElement>('.wr-body .wr-hide'); i++)
      interact(() => requiredTestValue(button('Next card')).click())
    interact(() => $(host, '.wr-hide').click())
    expect(S().wrappedBody).toBe(false)
    expect(host.querySelector<HTMLElement>('.wr-hide')).toBeNull()
  })
})

describe('the shell layer', () => {
  it('opens the stories from a ?wrapped= link once the app is set up, and puts the address back', async () => {
    seed()
    const loc = createMemoryLocationStore(['/stats?wrapped=2026'])
    setAppLocationStore(loc)
    setNav(loc.navigate)
    render(() => <WrappedLayer ready={true} />)
    expect(useWrappedUI.getState().year).toBe(2026)
    expect(loc.getSnapshot().location.search).toBe('')
    expect(loc.getSnapshot().location.pathname).toBe('/stats')
    // The stories load on first open.
    await vi.waitFor(() => expect(host.querySelector('[role="dialog"]')).not.toBeNull())
    expect(host.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe('Your 2026 in RepLedger')
  })
})
