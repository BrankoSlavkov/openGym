/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The cardio card in Solid (migration-plan.md, D5a): what the React card shows, and the sheet that
// adds, changes, moves and removes the goals (moved here from CardioWeek.test.tsx).
import { createElement } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { cardioGoalsOf } from '../lib/cardio-goals.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { $, $$, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import ReactCard from './CardioWeek.tsx'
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

/** What the card says and draws, the icons aside (Lucide here, openGym's own in React). */
const shape = (host: Element) => ({
  text: host.textContent,
  bars: $$(host, '.cardio-bar').map((b) => [b.className, b.style.getPropertyValue('--h')]),
  line: host.querySelector<HTMLElement>('.cardio-goal')?.style.getPropertyValue('--g'),
  label: host.querySelector('.cardio-bars')?.getAttribute('aria-label'),
  progress: $$(host, '[role="progressbar"]').map((p) => [
    p.tagName,
    p.getAttribute('aria-label'),
    p.getAttribute('aria-valuemin'),
    p.getAttribute('aria-valuemax'),
    p.getAttribute('aria-valuenow'),
    $(p, 'i').style.getPropertyValue('--p'),
  ]),
  rows: $$(host, '.cardio-goal-row').map((r) => [r.className, r.getAttribute('data-goal')]),
})

describe('the cardio card (Solid)', () => {
  it.each<[string, Partial<ProfileState>]>([
    ['an old minutes goal', { cardioGoal: 150, workouts: [run(45, 7)] }],
    ['a goal reached', { cardioGoal: 30, workouts: [run(45, 7)] }],
    ['cardio and no goal', { workouts: [run(45, 7)] }],
    ['a goal alone', { cardioGoals: [{ kind: 'swim', unit: 'km', v: 2 }] }],
    ['nothing', {}],
    [
      'several goals, in miles',
      {
        unit: 'lb',
        cardioGoals: [
          { kind: 'run', unit: 'km', v: 16.093 },
          { kind: 'any', unit: 'min', v: 150 },
          { kind: 'run', unit: 'n', v: 3 },
        ],
        workouts: [run(45, 8.047)],
      },
    ],
  ])('shows what the React card shows: %s', (name, patch) => {
    seed(patch)
    const host = render(() => <Card />)
    expect(shape(host)).toEqual(shape(render(createElement(ReactCard, { S: useStore.getState().S }))))
    expect(host.querySelector('[data-cardio-week]') === null).toBe(name === 'nothing')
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
