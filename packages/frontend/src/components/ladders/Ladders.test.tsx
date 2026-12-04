/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Skill ladders in Solid (migration-plan.md, E1; the React Ladders.tsx had no test of its own): the
// list with the rungs you reached, Train it putting the next rung into a routine on the Skill ladder
// rule (a rung already there moves up), and your own ladder made, reordered and deleted.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { LADDERS } from '../../lib/ladders.ts'
import { LADDER_TOP } from '../../lib/progression.ts'
import type { Routine, Workout } from '../../lib/domain-types.ts'
import { requiredTestValue } from '../../test-required.ts'
import { $ } from '../../test-dom.test-util.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { laddersSheet, loadSolidSheets } from '../sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from '../sheets/top-sheet.test-util.ts'
import { addRung, ladderProgress, moveRung } from './ladders-core.ts'

beforeAll(() => loadSolidSheets())

const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const PUSH = requiredTestValue(LADDERS.find((l) => l.id === 'push-up'))
const done = (id: string): Workout => ({
  id: 'w-' + id,
  d: '2026-11-01',
  start: 1,
  end: 2,
  name: 'Skills',
  prs: [],
  entries: [{ id, target: { sets: 1, reps: 8 }, sets: [{ w: 0, r: 8, done: true }] }],
})
const routine = (id: string, ex: string[]): Routine => ({
  id,
  name: 'Calisthenics',
  emoji: 'dumbbell',
  ex: ex.map((e) => ({ id: e, sets: 4, reps: 8 })),
})
const card = (host: HTMLElement, id: string) =>
  requiredTestValue(host.querySelector<HTMLElement>(`[data-ladder="${id}"]`))
const tap = (el: Element | null | undefined) => interact(() => requiredTestValue(el as HTMLElement | null).click())

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: { ...structuredClone(DEF), routines: [], workouts: [], ladders: [] } })
})
afterEach(() => unmountAll(mounted))

describe('the ladders sheet', () => {
  it('lists every chain with the rungs you reached and the one to train next', () => {
    useStore.setState((s) => ({ S: { ...s.S, workouts: [done(PUSH.steps[1])] } }))
    laddersSheet()
    const host = mountTopSheet(mounted)
    expect($(host, 'h3').textContent).toBe('Skill ladders')
    expect(host.querySelectorAll('.ladder-card')).toHaveLength(LADDERS.length)
    const push = card(host, 'push-up')
    expect($(push, 'h3').textContent).toBe('Push-up ladder')
    expect(push.textContent).toContain(`Rung 2 of ${PUSH.steps.length}`)
    const steps = [...push.querySelectorAll('.ladder-step')].map((li) => li.className.replace('ladder-step ', ''))
    expect(steps.slice(0, 3)).toEqual(['is-done', 'is-done', 'is-next'])
    expect($(push, '.ladder-tag').textContent).toBe('Next up')
    expect(card(host, 'dip').textContent).toContain('Not started')
    expect($(card(host, 'dip'), '.ladder-tag').textContent).toBe('Start here')
  })

  it('Train it puts the next rung into a routine on the Skill ladder rule, moving one already there up', () => {
    useStore.setState((s) => ({
      S: { ...s.S, workouts: [done(PUSH.steps[0])], routines: [routine('r1', [PUSH.steps[0], '0043'])] },
    }))
    laddersSheet()
    const host = mountTopSheet(mounted)
    tap($(card(host, 'push-up'), 'button[aria-label="Push-up ladder: Train it"]'))
    const train = mountTopSheet(mounted)
    expect(train.textContent).toContain('moves up')
    tap(train.querySelector('.list .item'))
    const slot = S().routines[0].ex[0]
    expect(slot).toMatchObject({ id: PUSH.steps[1], prog: 'ladder', reps: LADDER_TOP, bodyweight: true, sets: 4 })
    expect(S().routines[0].ex).toHaveLength(2)
    expect(useUI.getState().toastMsg).toMatch(/is in Calisthenics, on the Skill ladder rule\.$/)
  })

  it('Train it into a new routine names it after the ladder', () => {
    laddersSheet()
    const host = mountTopSheet(mounted)
    tap($(card(host, 'dip'), 'button[aria-label="Dip ladder: Train it"]'))
    const train = mountTopSheet(mounted)
    tap(buttonIn(train, 'New routine')?.closest('button') ?? [...train.querySelectorAll('.item')].at(-1))
    expect(S().routines.at(-1)).toMatchObject({ name: 'Dip ladder' })
    expect(S().routines.at(-1)?.ex[0].prog).toBe('ladder')
  })

  it('makes your own ladder, which then edits and deletes', () => {
    laddersSheet()
    const host = mountTopSheet(mounted)
    tap(buttonIn(host, 'Make your own ladder'))
    const edit = mountTopSheet(mounted)
    expect($(edit, 'h3').textContent).toBe('New ladder')
    expect(requiredTestValue(buttonIn(edit, 'Save')).disabled).toBe(true)
    // A ladder needs two rungs; the picker is its own sheet's test, so the store gets them here.
    interact(() =>
      useStore.getState().update((s) => {
        s.ladders = [{ id: 'mine', name: 'Pistol', steps: [PUSH.steps[0], PUSH.steps[1]] }]
      }),
    )
    expect(card(host, 'mine').textContent).toContain('Pistol')
    tap($(card(host, 'mine'), 'button[aria-label="Pistol: Edit"]'))
    const own = mountTopSheet(mounted)
    expect($(own, 'h3').textContent).toBe('Edit ladder')
    const first = own.querySelectorAll<HTMLButtonElement>('.ladder-edit-list button[aria-label^="Move"]')[0]
    expect(first.disabled).toBe(true)
    tap(own.querySelectorAll('.ladder-edit-list button[aria-label$=" down"]')[0])
    interact(() => typeInto(own.querySelector('input[aria-label="Ladder name"]'), 'Pistol squat'))
    tap(buttonIn(own, 'Save'))
    expect(S().ladders?.[0]).toMatchObject({ name: 'Pistol squat', steps: [PUSH.steps[1], PUSH.steps[0]] })
    expect(useUI.getState().toastMsg).toBe('Saved “Pistol squat”.')
    tap($(card(host, 'mine'), 'button[aria-label="Pistol squat: Edit"]'))
    const again = mountTopSheet(mounted)
    tap(buttonIn(again, 'Delete ladder'))
    const confirm = mountTopSheet(mounted)
    tap(buttonIn(confirm, 'Delete'))
    expect(S().ladders ?? []).toHaveLength(0)
  })
})

describe('ladders-core', () => {
  it('moves, adds and words the progress as the sheets show it', () => {
    expect(moveRung(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveRung(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(addRung(['a'], 'a')).toEqual(['a'])
    expect(addRung(['a'], 'b')).toEqual(['a', 'b'])
    expect(ladderProgress(-1, 5)).toEqual({ next: 0, text: 'Not started' })
    expect(ladderProgress(4, 5)).toEqual({ next: 4, text: 'Top rung reached' })
    expect(ladderProgress(1, 5)).toEqual({ next: 2, text: 'Rung 2 of 5' })
  })
})
