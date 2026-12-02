/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid Focus view on the workout's own functions (focus/focus-screen.test-util.ts): its fields
// and menus. With FocusView.card, .flow and .later: the Focus cases of FocusView.test.tsx,
// Workout.test.tsx and Workout.incline.test.tsx.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'
import type { SetRow } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact } from '../test-mount.ts'
import {
  cleanUp,
  drawn,
  item,
  labels,
  mount,
  named,
  openMenu,
  pick,
  q,
  rate,
  row,
  squat,
  tap,
  text,
} from './focus/focus-dom.test-util.ts'
import { entryAt, setAt } from './focus/focus-screen.test-util.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

beforeAll(() => loadSolidSheets())
afterEach(cleanUp)

const sides = (over: SetRow = {}): SetRow =>
  row(false, { w: 20, r: 10, sides: { L: { w: 20, r: 5, done: false }, R: { w: 20, r: 5, done: false } }, ...over })
const perSide = (sets: SetRow[]) =>
  squat(sets, { id: '0410', target: { mode: 'reps', reps: 10, weight: 20, side: true } })

describe('the set on screen', () => {
  it('is the first one left to do, with its prescription and controls', () => {
    const target = { mode: 'reps' as const, reps: 5, repsMin: 3, weight: 60, restSec: 120 }
    mount([squat([row(true), row(), row()], { target })])
    expect(drawn.host.querySelectorAll('[data-testid="focus-set"]')).toHaveLength(1)
    const badges = [...drawn.host.querySelectorAll('.focus-badge')].map((el) => el.textContent)
    expect(badges.slice(0, 4)).toEqual(['2/3', '3–5 Reps', '@ 60 kg', 'Rest 120s'])
    expect(named('Previous set')?.disabled).toBe(false)
    expect(named('Next set')?.disabled).toBe(false)
    expect($(drawn.host, '[data-testid="focus-set"]').className).toBe('focus-set')
  })

  it('takes typing and steps: the field keeps its focus and what is typed', () => {
    mount([squat([row(), row()])])
    const load = $<HTMLInputElement>(drawn.host, 'input[aria-label="load"]')
    load.focus()
    interact(() => typeInto(load, '62.'))
    expect(setAt().w).toBe(62)
    expect(load.value).toBe('62.')
    interact(() => typeInto(load, '62.5'))
    expect(setAt().w).toBe(62.5)
    expect(document.activeElement).toBe(load)
    expect(q('input[aria-label="load"]')).toBe(load)
    tap(named('Increase reps'))
    expect(setAt().r).toBe(6)
    expect($<HTMLInputElement>(drawn.host, 'input[aria-label="reps"]').value).toBe('6')
  })

  it('moves with chevrons, dots and Skip without completing a set', () => {
    mount([squat([row(), row(), row()])])
    tap(named('Next set'))
    expect(text()).toContain('2/3')
    tap(named('Set 3'))
    expect(text()).toContain('3/3')
    expect(named('Skip set')?.disabled).toBe(true)
    expect(named('Next set')?.disabled).toBe(true)
    tap(named('Previous set'))
    expect(text()).toContain('2/3')
    tap(named('Skip set'))
    expect(text()).toContain('3/3')
    expect([...drawn.host.querySelectorAll('.focus-dots button')].map((b) => b.classList.contains('active'))).toEqual([
      false,
      false,
      true,
    ])
    expect(entryAt().sets.every((set) => !set.done)).toBe(true)
  })

  it('locks a later set while keeping it inspectable', () => {
    mount([squat([row(), row()])], { effort: 'rpe' })
    tap(named('Next set'))
    expect($(drawn.host, '[data-testid="focus-set"]').className).toBe('focus-set locked')
    expect($(drawn.host, '[role="status"]').textContent).toBe('Complete set 1 to edit this one.')
    for (const name of ['Increase load', 'Increase reps', 'RPE']) expect(named(name)?.disabled, name).toBe(true)
    tap(named('Previous set'))
    expect(q('[role="status"]')).toBeNull()
    expect(named('Increase load')?.disabled).toBe(false)
  })

  it('locks and mutes a completed set, and opens it again', () => {
    mount([squat([row()])], { effort: 'rpe' })
    const load = () => $<HTMLInputElement>(drawn.host, 'input[aria-label="load"]')
    const plain = load().className
    tap(named('Complete set'))
    expect($(drawn.host, '[data-testid="focus-set"]').className).toBe('focus-set complete')
    expect(named('Complete set')?.textContent).toBe('Completed')
    expect(drawn.host.querySelectorAll('[data-testid="focus-set"] .stp input:disabled')).toHaveLength(2)
    for (const name of ['Increase load', 'Increase reps', 'RPE']) expect(named(name)?.disabled, name).toBe(true)
    expect(load().className).not.toBe(plain)
    tap(named('Complete set'))
    expect(setAt().done).toBe(false)
    expect(load().disabled).toBe(false)
    expect(load().className).toBe(plain)
  })

  it('draws nothing once the exercise is gone from the session', () => {
    mount([squat([row()])])
    interact(() => useStore.getState().update((s) => void (s.active = null)))
    expect(drawn.host.textContent).toBe('')
  })
})

describe('effort', () => {
  it('opens the shared picker on the profile scale and keeps the pick on the set', () => {
    mount([squat([row()])], { effort: 'rpe' })
    expect(named('RPE')?.textContent).toBe('RPE')
    expect(named('RPE')?.classList.contains('is-empty')).toBe(true)
    tap(named('RPE'))
    rate('6.5')
    expect(setAt().rpe).toBe(6.5)
    expect(named('RPE')?.textContent).toBe('6.5')
    expect(named('RPE')?.classList.contains('is-empty')).toBe(false)
    // Its background too (happy-dom drops a color-mix background).
    expect(named('RPE')?.style.color).toBeTruthy()
    expect(named('RPE')?.style.borderColor).toBe(named('RPE')?.style.color)
  })

  it('follows the scale in Settings, and hides with none', () => {
    mount([squat([row()])])
    expect(named('RPE')).toBeNull()
    expect(named('RIR')).toBeNull()
    interact(() => useStore.getState().update((s) => void (s.effort = 'rir')))
    tap(named('RIR'))
    rate('2')
    expect(setAt().rir).toBe(2)
  })
})

describe('per side', () => {
  const inSide = (side: 'L' | 'R', sel: string) =>
    drawn.host.querySelectorAll<HTMLButtonElement>(`[data-focus-side="${side}"] ${sel}`)

  it('edits and completes each side on its own', () => {
    mount([perSide([sides()])])
    expect(drawn.host.querySelectorAll('[data-focus-side]')).toHaveLength(2)
    expect(text()).toContain('Per side')
    tap(inSide('L', 'button[aria-label="Increase reps"]')[0])
    expect(setAt().sides?.L.r).toBe(6)
    expect(setAt().sides?.R.r).toBe(5)
    tap(named('Complete left side'))
    expect(setAt().sides?.L.done).toBe(true)
    expect(setAt().done).toBe(false)
    expect(inSide('L', 'button[aria-label="Increase reps"]')[0].disabled).toBe(true)
    expect(inSide('R', 'button[aria-label="Increase reps"]')[0].disabled).toBe(false)
  })

  it('adds a drop and a burst to both sides, and edits them one side at a time', () => {
    mount([perSide([sides()])])
    pick('Set menu', 'Add drop set')
    expect(inSide('L', '.focus-extra')[0].textContent).toContain('Drop 1')
    const left = inSide('L', '.focus-extra button[aria-label="Increase load"]')
    const before = setAt().sides?.R.drops?.[0]?.w
    tap(left[0])
    expect(setAt().sides?.L.drops?.[0]?.w).toBeGreaterThan(before ?? NaN)
    expect(setAt().sides?.R.drops?.[0]?.w).toBe(before)

    pick('Set menu', 'Add burst')
    const extras = [...inSide('L', '.focus-extra')]
    expect(extras.map((el) => el.querySelector('span')?.textContent)).toEqual(['Drop 1', 'Burst 1'])
    tap(extras[1].querySelector<HTMLElement>('button[aria-label="Increase reps"]'))
    expect(setAt().sides?.L.clusters?.[0]?.r).toBe(4)
    expect(setAt().sides?.R.clusters?.[0]?.r).toBe(3)
  })

  it('draws the plain fields when the set on screen is no per-side one', () => {
    mount([perSide([sides(), row()])])
    expect(q('[data-focus-side]')).toBeTruthy()
    tap(named('Next set'))
    expect(q('[data-focus-side]')).toBeNull()
    expect(drawn.host.querySelectorAll('input[aria-label="reps"]')).toHaveLength(1)
    tap(named('Previous set'))
    expect(drawn.host.querySelectorAll('[data-focus-side]')).toHaveLength(2)
  })
})

describe('drops, bursts and the set menu', () => {
  const extras = { drops: [{ w: 45, r: 8 }], clusters: [{ r: 3, restSec: 15 }] }

  it('keeps drop and burst rows editable, a burst with the reps of the set', () => {
    mount([squat([row(false, { r: 8, ...extras })])])
    expect([...drawn.host.querySelectorAll('.focus-extra')].map((el) => el.querySelector('span')?.textContent)).toEqual(
      ['Drop 1', 'Burst 1'],
    )
    const all = (name: string) => drawn.host.querySelectorAll<HTMLElement>(`button[aria-label="${name}"]`)
    tap(all('Increase load')[1])
    tap(all('Increase reps')[2])
    expect(setAt().drops?.[0]?.w).toBe(50)
    expect(setAt().clusters?.[0]?.r).toBe(4)
    expect(setAt().r).toBe(9)
    const dropReps = drawn.host.querySelectorAll<HTMLInputElement>('.focus-extra input[aria-label="reps"]')[0]
    dropReps.focus()
    interact(() => typeInto(dropReps, '12'))
    expect(setAt().drops?.[0]?.r).toBe(12)
    expect(document.activeElement).toBe(dropReps)
  })

  it('opens every set action, in order, and shows a set taken to failure', () => {
    mount([squat([row(false, extras)])])
    const menu = openMenu('Set menu')
    expect(labels(menu)).toEqual(['Taken to failure', 'Add drop set', 'Add burst', 'Mark as warm-up', 'Delete set'])
    expect(item(menu, 'Delete set')?.getAttribute('aria-disabled')).toBe('true')
    tap(item(menu, 'Taken to failure'))
    expect(setAt().failure).toBe(true)
    expect(q('.focus-failure')?.textContent).toBe('F')
    // A warm-up is never taken to failure.
    pick('Set menu', 'Mark as warm-up')
    expect(setAt().phase).toBe('warmup')
    expect(setAt().failure).toBeUndefined()
    expect(q('[role="img"][aria-label="Warm-up"]')).toBeTruthy()
    expect(named('Set note')).toBeNull()
  })

  it('uses the rest-pause duration of the exercise for a new burst, else the profile one', () => {
    const target = { reps: 5, weight: 95, intensifier: { type: 'restpause' as const, restSec: 7 } }
    mount([squat([row()], { target }), squat([row()])], { restPauseSec: 22 })
    pick('Set menu', 'Add burst')
    expect(setAt().clusters?.[0]?.restSec).toBe(7)
    interact(() => useStore.getState().update((s) => void (s.active && (s.active.cur = 1))))
    pick('Set menu', 'Add burst')
    expect(setAt(0, 1).clusters?.[0]?.restSec).toBe(22)
  })
})

describe('the exercise menu', () => {
  it('adds a set, shown when the others are done, and a warm-up in front', () => {
    mount([squat([row(true), row(true)])])
    tap(named('Set 1'))
    pick('More', 'Add set')
    expect(entryAt().sets).toHaveLength(3)
    expect(setAt(2)).toMatchObject({ w: 60, r: 5, done: false })
    expect(q('.focus-dots button.active')?.getAttribute('aria-label')).toBe('Set 3')
    pick('More', 'Add warm-up set')
    expect(entryAt().sets).toHaveLength(4)
    expect(entryAt().sets.filter((set) => set.phase === 'warmup')).toHaveLength(1)
  })

  it('keeps the exercise out of progression, says so, and undoes it', () => {
    mount([squat([row()])])
    pick('More', 'Don’t count for progression')
    expect(entryAt().noProg).toBe(true)
    const warning = $(drawn.host, '.focus-prescription .focus-badge.warning')
    expect(warning.textContent).toContain('Not counted for progression')
    expect(item(openMenu('More'), 'Don’t count for progression')?.querySelector('.menu-on.is-on')).toBeTruthy()
    tap(warning.querySelector('button'))
    expect(entryAt().noProg).toBeUndefined()
    expect(q('.focus-badge.warning')).toBeNull()
  })

  it('is laid out like the Cards menu, title-cased, with what there is to do', () => {
    const settings = vi.fn()
    mount([squat([row()]), squat([row()])], {}, { onProgressionSettings: settings, busy: true })
    const menu = openMenu('More')
    expect($(menu, 'h3').className).toBe('capitalize')
    expect(labels(menu)).toEqual([
      'Add set',
      'Add warm-up set',
      'Add note',
      'Swap exercise',
      'History',
      'Exercise settings',
      'Plate loading',
      'Watch on YouTube',
      'Make superset with next',
      'Don’t count for progression',
      'Remove exercise',
    ])
    for (const label of ['Swap exercise', 'Remove exercise'])
      expect(item(menu, label)?.getAttribute('aria-disabled'), label).toBe('true')
    tap(item(menu, 'Exercise settings'))
    expect(settings).toHaveBeenCalledTimes(1)
  })
})
