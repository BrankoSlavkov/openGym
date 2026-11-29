import { legacyProfileFixture } from './profile.test-util.ts'
import { mountTopSheet } from '../components/sheets/top-sheet.test-util.ts'
import { pickInPicker } from './sheet-flow.test-util.ts'
import { EXIDX } from '../lib/exercises.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import StructuralBalance from './StructuralBalance.tsx'
import { drawStats } from './stats-screen.test-util.ts'
import { setNav } from '../lib/nav.ts'
import { buildDemoState } from '../lib/demoSeed.ts'
import { TEMPLATE_LIST } from '../lib/structuralBalanceTemplates.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
// The weigh-in sheet is Solid (B2), loaded on first use; loaded ahead, it opens in the same tick.
beforeAll(() => loadSolidSheets())

const navSpy = vi.fn()
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => navSpy }))

const clone = (value: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(value))

const mounted: TestRoot[] = []
function render() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(<StructuralBalance />))
  return host
}

function setDoneSet(w: number, r: number) {
  return { done: true, w, r }
}
function workoutAt(id: string, start: string|number|Date, sets: { done: boolean; w: number; r: number }[]) {
  return { id: 'w-' + id, d: new Date(start).toISOString(), start, entries: [{ id, sets }] }
}

beforeEach(() => {
  navSpy.mockClear()
  localStorage.clear()
  useUI.setState({ sheets: [] })
  const S = clone(DEF)
  S.workouts = [workoutAt('0030', Date.now(), [setDoneSet(100, 1)])] // narrowBench anchor logged
  useStore.setState({ S, user: null })
  document.body.innerHTML = ''
})

afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('StructuralBalance view', () => {
  it('renders every role of the default (Poliquin) template', () => {
    const host = render()
    const rows = host.querySelectorAll<HTMLElement>('[data-role-id]')
    expect(rows.length).toBe(9)
    expect(requiredTestValue(host.querySelector<HTMLElement>('[data-role-id="narrowBench"]')).textContent).toContain('Balanced')
    expect(requiredTestValue(host.querySelector<HTMLElement>('[data-role-id="deadlift"]')).textContent).toContain('No data')
  })

  it('switching templates via the Segmented control recomputes the role list', () => {
    const host = render()
    const atgButton = [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === 'ATG')
    expect(atgButton).toBeTruthy()
    void interact(() => requiredTestValue(atgButton).click())

    expect(useStore.getState().S.balanceTemplate).toBe('atg')
    const rows = host.querySelectorAll<HTMLElement>('[data-role-id]')
    expect(rows.length).toBe(8)
    expect(host.querySelector<HTMLElement>('[data-role-id="nordicCurl"]')).toBeTruthy()
  })

  it('a role with no matching exercise ever logged shows "No data" without throwing', () => {
    const host = render()
    const deadlift = host.querySelector<HTMLElement>('[data-role-id="deadlift"]')
    expect(requiredTestValue(deadlift).textContent).toContain('No data')
  })

  // `.mrow .nm` is one line with an ellipsis that never reaches the label's block lines, so a
  // long label (German, Russian, Hungarian at 360 px) lost its reps and "each hand" to the clip.
  it("lets every role's label and exercise wrap rather than cutting them off", () => {
    const host = render()
    for (const tpl of TEMPLATE_LIST) {
      const button = [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === tpl.label)
      void interact(() => requiredTestValue(button).click())
      for (const row of host.querySelectorAll<HTMLElement>('[data-role-id]')) {
        const name = row.querySelector<HTMLElement>('.nm')
        expect(requiredTestValue(name).style.whiteSpace, row.dataset.roleId).toBe('normal')
        expect(requiredTestValue(name).style.overflowWrap, row.dataset.roleId).toBe('anywhere')
        for (const line of requiredTestValue(name).children) expect(line instanceof HTMLElement ? line.style.whiteSpace : undefined).not.toBe('nowrap')
      }
    }
  })

  it('falls back to the default template for a stored id that is not one, prototype names included', () => {
    for (const id of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'gone', 7, null]) {
      useStore.setState({ S: legacyProfileFixture(Object.assign({}, useStore.getState().S, { balanceTemplate: id })) })
      const host = render()
      expect(host.querySelectorAll<HTMLElement>('[data-role-id]').length, String(id)).toBe(9)
      expect(requiredTestValue(host.querySelector<HTMLButtonElement>('.seg button[aria-pressed="true"]')).textContent).toBe('Poliquin')
      interact(() => {
        mounted.splice(0).forEach((root) => root.unmount())
      })
      document.body.innerHTML = ''
    }
  })

  // Catalogue names are lower case ("barbell full squat"); every other list capitalises an English
  // one (exerciseNameClass), while a translated name keeps its own casing.
  it("capitalises each row's exercise name like the other lists, and only the name", () => {
    const host = render()
    for (const row of host.querySelectorAll<HTMLElement>('[data-role-id]')) {
      const name = row.querySelector<HTMLElement>('[data-exercise-name]')
      expect(requiredTestValue(name).classList.contains('capitalize'), row.dataset.roleId).toBe(true)
      expect(requiredTestValue(name).textContent.length).toBeGreaterThan(0)
    }
    expect(requiredTestValue(host.querySelector<HTMLElement>('[data-role-id="narrowBench"] [data-exercise-name]')).textContent).toBe(
      'barbell close-grip bench press',
    )
  })

  it("every lift's Change exercise says which lift it is for (P4)", () => {
    const host = render()
    const btns = [...host.querySelectorAll<HTMLButtonElement>('[data-role-id] button')].filter((b) =>
      b.textContent.includes('Change exercise'),
    )
    expect(btns.length).toBeGreaterThan(3)
    const names = btns.map((b) => b.getAttribute('aria-label'))
    expect(new Set(names).size).toBe(names.length)
    expect(names.every((n) => /\S: Change exercise$/.test(requiredTestValue(n)))).toBe(true)
  })

  it("picking a role's own default exercise does not mark it custom", () => {
    const host = render()
    const row = host.querySelector<HTMLElement>('[data-role-id="inclineBench"]')
    interact(() => requiredTestValue([...requiredTestValue(row).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes('Change exercise'))).click())
    pickInPicker(mountTopSheet(mounted), EXIDX['0047']) // barbell incline bench press, the role's default
    const after = host.querySelector<HTMLElement>('[data-role-id="inclineBench"]')
    expect(requiredTestValue(after).textContent).not.toContain('Custom')
    expect([...requiredTestValue(after).querySelectorAll<HTMLButtonElement>('button')].some((b) => b.textContent.includes('Use default exercise'))).toBe(
      false,
    )
  })

  it('asks for a weigh-in on a row that only lacks one, with a way to log it', () => {
    const S = clone(DEF)
    S.balanceTemplate = 'atg'
    S.workouts = [workoutAt('0085', Date.now(), [setDoneSet(80, 12)])]
    useStore.setState({ S, user: null })
    const host = render()
    const rdl = host.querySelector<HTMLElement>('[data-role-id="romanianDeadlift"]')
    expect(requiredTestValue(rdl).dataset.status).toBe('no-data')
    expect(requiredTestValue(rdl).textContent).toContain('Log your body weight to score this lift.')
    expect(host.querySelector<HTMLElement>('[data-role-id="goodMorning"] [data-needs-bodyweight]')).toBe(null)
    const log = [...requiredTestValue(rdl).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes('Log body weight'))
    // Two buttons side by side squeeze each other's labels onto two lines at 360 px (Hungarian):
    // the row wraps them instead.
    expect(requiredTestValue(requiredTestValue(log).parentElement).style.flexWrap).toBe('wrap')
    interact(() => requiredTestValue(log).click())
    expect(useUI.getState().sheets.length).toBe(1)

    interact(() =>
      useStore.getState().update((s) => {
        s.bodyweight.push({ d: '2026-01-01', w: 80, t: 1 })
      }),
    )
    const scored = host.querySelector<HTMLElement>('[data-role-id="romanianDeadlift"]')
    expect(requiredTestValue(scored).dataset.status).toBe('balanced')
    expect(requiredTestValue(scored).querySelector<HTMLElement>('[data-needs-bodyweight]')).toBe(null)
    expect([...requiredTestValue(scored).querySelectorAll<HTMLButtonElement>('button')].some((b) => b.textContent.includes('Log body weight'))).toBe(false)
  })

  it('says why a logged lift is not scored when its anchor never was', () => {
    const S = clone(DEF)
    S.workouts = [workoutAt('0047', Date.now(), [setDoneSet(57.5, 10)])] // incline bench, no close-grip bench
    useStore.setState({ S, user: null })
    const host = render()
    const incline = host.querySelector<HTMLElement>('[data-role-id="inclineBench"]')
    expect(requiredTestValue(incline).dataset.status).toBe('no-data')
    expect(requiredTestValue(incline).textContent).toContain('Not scored')
    expect(requiredTestValue(incline).textContent).not.toContain('No data')
    expect(requiredTestValue(requiredTestValue(incline).querySelector<HTMLElement>('[data-needs-anchor]')).textContent).toBe('Log the anchor lift to score this one.')
    const anchor = host.querySelector<HTMLElement>('[data-role-id="narrowBench"]')
    expect(requiredTestValue(anchor).textContent).toContain('No data')
    expect(requiredTestValue(anchor).querySelector<HTMLElement>('[data-needs-anchor]')).toBe(null)
    expect(host.querySelector<HTMLElement>('[data-role-id="frontSquat"] [data-needs-anchor]')).toBe(null) // not logged either
  })

  it('the back chevron navigates to /stats', () => {
    const host = render()
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(navSpy).toHaveBeenCalledWith('/stats')
  })

  it("changing a role's exercise via the picker saves an override and marks it custom", () => {
    const host = render()
    const row = host.querySelector<HTMLElement>('[data-role-id="inclineBench"]')
    const changeBtn = [...requiredTestValue(row).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes('Change exercise'))
    interact(() => requiredTestValue(changeBtn).click())

    const picker = mountTopSheet(mounted)
    expect(picker.querySelector('h3')?.textContent).toBe('Change exercise') // not the picker's own "Add exercise"
    pickInPicker(picker, EXIDX['0043']) // barbell full squat — deliberately not in inclineBench's whitelist

    const chosen = useStore.getState().S.balanceOverrides['poliquin:inclineBench']
    expect(chosen.id).toBe('0043')
    expect(chosen._ts).toBeGreaterThan(0)

    const updatedRow = host.querySelector<HTMLElement>('[data-role-id="inclineBench"]')
    expect(requiredTestValue(updatedRow).textContent).toContain('Custom')

    const resetBtn = [...requiredTestValue(updatedRow).querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent.includes('Use default exercise'),
    )
    expect(resetBtn).toBeTruthy()
    interact(() => requiredTestValue(resetBtn).click())
    // Cleared as a stamped entry, so the clear can win a sync against the other device's choice.
    const cleared = useStore.getState().S.balanceOverrides['poliquin:inclineBench']
    expect(cleared.id).toBe(null)
    expect(cleared._ts).toBeGreaterThanOrEqual(requiredTestValue(chosen._ts))
    const resetRow = host.querySelector<HTMLElement>('[data-role-id="inclineBench"]')
    expect(requiredTestValue(resetRow).textContent).not.toContain('Custom')
    expect([...requiredTestValue(resetRow).querySelectorAll<HTMLButtonElement>('button')].some((b) => b.textContent.includes('Use default exercise'))).toBe(
      false,
    )
  })
})

describe('the way in from Stats', () => {
  // Stats is Solid (D5b).
  const renderStats = () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    setNav(navSpy)
    drawStats(root, useStore.getState().S)
    return host
  }
  it("is a row in Stats' list of pages that opens the screen, once there is a workout to read", () => {
    const host = renderStats()
    const row = [...host.querySelectorAll<HTMLButtonElement>('[data-stats-links] button')].find(
      (b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Structural balance',
    )
    expect(row).toBeTruthy()
    expect(requiredTestValue(row).textContent).toContain('See which lift is holding back the rest.')
    void interact(() => requiredTestValue(row).click())
    expect(navSpy).toHaveBeenCalledWith('/structural-balance')
  })

  it('is not offered before the first workout', () => {
    useStore.setState({ S: clone(DEF), user: null })
    const host = renderStats()
    expect(host.textContent).not.toContain('Structural balance')
  })
})

// The demo build (VITE_DEMO=1) boots a guest on the seeded example profile and has no server:
// every template has to render against that profile, and score what it logs.
describe('on the demo profile', () => {
  it('renders every template and scores the lifts the example history has', () => {
    useStore.setState({ S: Object.assign(clone(DEF), buildDemoState()), user: null })
    const host = render()
    const scored: Record<string, (string | undefined)[] | undefined> = {}
    for (const tpl of TEMPLATE_LIST) {
      const button = [...host.querySelectorAll<HTMLButtonElement>('.seg button')].find((b) => b.textContent === tpl.label)
      void interact(() => requiredTestValue(button).click())
      const rows = [...host.querySelectorAll<HTMLElement>('[data-role-id]')]
      expect(rows.map((r) => r.dataset.roleId)).toEqual(tpl.roles.map((r) => r.id))
      scored[tpl.id] = rows.filter((r) => r.dataset.status !== 'no-data').map((r) => r.dataset.roleId)
    }
    expect(scored.thibaudeauPowerlifting).toEqual(expect.arrayContaining(['squat', 'bench']))
    expect(scored.atg).toEqual(expect.arrayContaining(['romanianDeadlift', 'atgDips']))
    expect(host.textContent).not.toContain('NaN')
    expect(host.textContent).not.toContain('undefined')
  })
})
