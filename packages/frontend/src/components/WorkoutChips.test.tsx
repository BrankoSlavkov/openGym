// @vitest-environment happy-dom
// The chip row at the top of a running workout, in Solid (migration-plan.md, E1): one numbered chip
// per exercise, a superset as one chip, filled as far as its work sets are ticked, the current one
// marked, a tap reported; the same buttons stay while sets are ticked.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import type { WorkoutEntry } from '../lib/domain-types.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { unmountAll } from './sheets/top-sheet.test-util.ts'
import { drawInto } from './workout-pieces/draw.test-util.ts'
import WorkoutChips from './WorkoutChips.tsx'

const mounted: TestRoot[] = []
afterEach(() => unmountAll(mounted))
const e = (id: string, done: boolean[], superset?: string): WorkoutEntry => ({
  id,
  target: { sets: done.length, reps: 5 },
  sets: done.map((d) => ({ w: 50, r: 5, done: d })),
  ...(superset ? { sg: superset } : {}),
})

describe('WorkoutChips', () => {
  it('numbers each exercise, joins a superset, says its state and reports a tap', () => {
    const [entries, setEntries] = createSignal([
      e('0043', [true, true]),
      e('0289', [true, false], 'a'),
      e('0025', [false], 'a'),
    ])
    const [cur, setCur] = createSignal(0)
    const pick = vi.fn()
    const host = drawInto(mounted, () => <WorkoutChips entries={entries()} cur={cur()} onPick={pick} />)
    const nav = requiredTestValue(host.querySelector('nav.chips.wchips'))
    expect(nav.getAttribute('aria-label')).toBe('Exercises in this workout')
    const chips = [...host.querySelectorAll<HTMLButtonElement>('.wchip')]
    expect(chips.map((c) => c.textContent)).toEqual(['1', '2'])
    expect(chips[0].getAttribute('aria-label')).toMatch(/^Exercise 1: .+ \(Finished\)$/)
    expect(chips[1].getAttribute('aria-label')).toMatch(/^Superset 2: .+ \+ .+ \(Started\)$/)
    expect(chips[1].querySelector('svg')).not.toBeNull() // the link icon of a superset
    expect(chips[0].getAttribute('aria-current')).toBe('step')
    expect(chips[0].className).toBe('wchip done cur')
    expect(chips[1].style.getPropertyValue('--f')).toBe(String(1 / 3))
    interact(() => chips[1].click())
    expect(pick.mock.calls[0][0]).toMatchObject({ n: 2, unit: [1, 2] })
    interact(() => setCur(1))
    expect(chips[0].hasAttribute('aria-current')).toBe(false)
    expect(chips[1].getAttribute('aria-current')).toBe('step')
    const measure = vi.spyOn(nav, 'getBoundingClientRect')
    interact(() => setEntries((list) => [list[0], e('0289', [true, true], 'a'), e('0025', [true], 'a')]))
    // The same buttons, now filled and finished.
    expect(host.querySelectorAll('.wchip')[1]).toBe(chips[1])
    expect(chips[1].className).toBe('wchip done cur')
    expect(measure).not.toHaveBeenCalled()
    interact(() => setCur(0))
    expect(measure).toHaveBeenCalledOnce()
  })

  it('is not there without exercises', () => {
    const host = drawInto(mounted, () => <WorkoutChips entries={[]} cur={0} onPick={() => {}} />)
    expect(host.innerHTML).toBe('')
  })
})
