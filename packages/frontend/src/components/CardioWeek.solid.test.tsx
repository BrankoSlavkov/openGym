/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The cardio card in Solid (migration-plan.md, D5a): the first goal big, the others as small rows, and
// the sheet that adds, changes, moves and removes the goals.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { cardioGoalsOf } from '../lib/cardio-goals.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, $$, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import CardioWeekCard from './CardioWeek.solid.tsx'
import { cardioGoalsSheet, loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const render = (view: Renderable) => {
  const host = document.createElement('div')
  const root = mountRoot(host)
  mounted.push(root)
  document.body.appendChild(host)
  interact(() => root.render(view))
  return host
}
const run = (min: number, km: number) => ({
  id: 'w' + min,
  d: new Date().toISOString().slice(0, 10),
  start: Date.now() - 3600e3,
  end: Date.now(),
  entries: [{ id: '0685', sets: [{ min, km, done: true }] }],
})
const seed = (patch: Partial<ProfileState>) =>
  useStore.setState({ S: { ...structuredClone(DEF), unit: 'kg', workouts: [], ...patch }, user: null })
const goals = () => cardioGoalsOf(useStore.getState().S)
function Card() {
  const S = useStore.select((s) => s.S)
  return <CardioWeekCard S={S()} />
}
const tap = (host: ParentNode, text: string) => interact(() => must(buttonIn(host, text), text).click())
const openSheet = () => {
  cardioGoalsSheet()
  return mountTopSheet(mounted)
}

beforeAll(() => loadSolidSheets())
beforeEach(() => useUI.setState({ sheets: [] }))
afterEach(() => {
  unmountAll(mounted)
  document.body.replaceChildren()
})

const num = (host: Element) => $(host, '.cardio-num').textContent
const bar = (root: Element) => $(root, '[role="progressbar"]')

describe('the cardio card (Solid)', () => {
  it('shows an old minutes goal the way it did', () => {
    seed({ cardioGoal: 150, workouts: [run(45, 7)] })
    const host = render(() => <Card />)
    expect(num(host)).toBe('45 of 150 min')
    expect(bar(host).tagName).toBe('DIV')
    expect(bar(host).getAttribute('aria-label')).toBe('Cardio this week')
    expect(bar(host).getAttribute('aria-valuemax')).toBe('150')
    expect(bar(host).getAttribute('aria-valuenow')).toBe('45')
    expect($(host, '.pbar i').style.getPropertyValue('--p')).toBe('0.3')
    expect($(host, '.cardio-goal').style.getPropertyValue('--g')).toBe('1')
    expect($$(host, '.cardio-bar')).toHaveLength(8)
    expect($(host, '.cardio-bar.now').style.getPropertyValue('--h')).toBe('0.3')
    expect($(host, '.cardio-bars').getAttribute('aria-label')).toMatch(/: 0 min, .+: 45 min$/)
    expect(host.querySelector('.cardio-goals')).toBeNull()
    expect(host.textContent).not.toContain('Goal reached')
  })

  it('says when the goal is reached, and shows cardio with no goal', () => {
    seed({ cardioGoal: 30, workouts: [run(45, 7)] })
    const reached = render(() => <Card />)
    expect(reached.textContent).toContain('Goal reached. Your heart says thanks.')
    expect(bar(reached).getAttribute('aria-valuenow')).toBe('30')
    seed({ workouts: [run(45, 7)] })
    const host = render(() => <Card />)
    expect(num(host)).toBe('45 min')
    expect(buttonIn(host, 'Goal')).toBeDefined()
    expect(host.querySelector('[role="progressbar"]')).toBeNull()
    expect(host.querySelector('.cardio-goal')).toBeNull()
  })

  it('puts the first goal big and the others in small rows, in the profile unit', () => {
    seed({
      unit: 'lb',
      cardioGoal: 150,
      cardioGoals: [
        { kind: 'run', unit: 'km', v: 16.093 },
        { kind: 'any', unit: 'min', v: 150 },
        { kind: 'run', unit: 'n', v: 3 },
      ],
      workouts: [run(45, 8.047)],
    })
    const host = render(() => <Card />)
    expect($(host, '.cardio-kind').textContent).toBe('Run')
    expect(num(host)).toBe('5 of 10 mi')
    const rows = $$(host, '.cardio-goal-row')
    expect(rows.map((r) => $(r, '.cg-num').textContent)).toEqual(['45 of 150 min', '1 of 3 sessions'])
    expect(rows.map((r) => r.getAttribute('data-goal'))).toEqual(['any-min', 'run-n'])
    expect(rows.map((r) => [bar(r).tagName, bar(r).getAttribute('aria-valuenow')])).toEqual([
      ['SPAN', '45'],
      ['SPAN', '1'],
    ])
    expect($$(host, '.cardio-bar')).toHaveLength(8)
    expect(buttonIn(host, 'Goals')).toBeDefined()
  })

  it('stays away with no cardio and no goal, and shows with a goal alone', () => {
    seed({})
    expect(render(() => <Card />).querySelector('[data-cardio-week]')).toBeNull()
    seed({ cardioGoals: [{ kind: 'swim', unit: 'km', v: 2 }] })
    expect(num(render(() => <Card />))).toBe('0 of 2,000 m')
  })

  it('keeps its bars and rows when a goal is met', () => {
    seed({
      cardioGoal: 150,
      cardioGoals: [
        { kind: 'any', unit: 'min', v: 150 },
        { kind: 'run', unit: 'n', v: 1 },
      ],
    })
    const host = render(() => <Card />)
    const row = $(host, '.cardio-goal-row')
    const now = $(host, '.cardio-bar.now')
    expect(row.classList.contains('met')).toBe(false)
    interact(() => useStore.setState((s) => ({ S: { ...s.S, workouts: [run(160, 20)] } as ProfileState })))
    expect($(host, '.cardio-goal-row')).toBe(row)
    expect(row.classList.contains('met')).toBe(true)
    expect($(host, '.cardio-bar.now')).toBe(now)
    expect(now.classList.contains('met')).toBe(true)
  })
})

describe('the goals sheet', () => {
  it('opens from the card, adds a goal of any number of minutes, then a swim in metres', () => {
    seed({ workouts: [run(45, 7)] })
    tap(
      render(() => <Card />),
      'Goal',
    )
    const host = mountTopSheet(mounted)
    expect(host.textContent).toContain('No goal yet')
    tap(host, 'Add a goal')
    const input = $<HTMLInputElement>(host, '.stp input')
    expect(input.value).toBe('150')
    interact(() => typeInto(input, '170'))
    expect($(host, '.stp input')).toBe(input) // typing keeps the field
    tap(host, 'Add')
    expect(useStore.getState().S.cardioGoal).toBe(170)
    expect(goals()).toEqual([{ kind: 'any', unit: 'min', v: 170 }])
    tap(host, 'Add a goal')
    interact(() => $(host, '[data-kind="swim"]').click())
    tap(host, 'Distance')
    expect($<HTMLInputElement>(host, '.stp input').value).toBe('1000')
    expect($(host, '.stp .val i').textContent).toBe('m')
    interact(() => must($$(host, '.stp button')[1]).click())
    tap(host, 'Add')
    expect(goals()).toEqual([
      { kind: 'any', unit: 'min', v: 170 },
      { kind: 'swim', unit: 'km', v: 1.25 },
    ])
  })

  it('moves a goal first and removes one, the old number going with it', () => {
    seed({
      cardioGoal: 150,
      cardioGoals: [
        { kind: 'any', unit: 'min', v: 150 },
        { kind: 'ride', unit: 'n', v: 2 },
      ],
    })
    const host = openSheet()
    interact(() => must($$(host, '.lrow')[1]).click())
    tap(host, 'Show first')
    expect(goals().map((g) => g.kind)).toEqual(['ride', 'any'])
    interact(() => must($$(host, '.lrow')[1]).click())
    tap(host, 'Remove goal')
    expect(goals()).toEqual([{ kind: 'ride', unit: 'n', v: 2 }])
    expect(useStore.getState().S.cardioGoal).toBe(0)
  })

  it('offers distance only where it means something', () => {
    seed({})
    const host = openSheet()
    tap(host, 'Add a goal')
    expect(buttonIn(host, 'Distance')).toBeUndefined()
    interact(() => $(host, '[data-kind="run"]').click())
    expect(buttonIn(host, 'Distance')).toBeDefined()
    interact(() => $(host, '[data-kind="stairs"]').click())
    expect(buttonIn(host, 'Distance')).toBeUndefined()
  })
})
