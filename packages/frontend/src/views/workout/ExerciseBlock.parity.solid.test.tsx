/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The exercise block drawn by React and by Solid side by side (migration-plan.md, E3a): both build the
// same context (block-build.ts) and say the same lines (block-lines.ts, set-item-core.ts...), so the
// markup must match, icons aside (Lucide in Solid) and the options hint's generated id.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createElement } from 'react'
import type { ActiveEntry, AppState } from '../../lib/domain-types.ts'
import type { TestRoot } from '../../test-mount.ts'
import { useUI, type UIState } from '../../store/useUI.ts'
import { unmountAll } from '../../components/sheets/top-sheet.test-util.ts'
import { drawInto, withoutIcons } from '../../components/workout-pieces/draw.test-util.ts'
import ReactBlock from './ExerciseBlock.tsx'
import SolidBlock from './ExerciseBlock.solid.tsx'
import type { ExerciseBlockProps } from './block-ctx.ts'
import { blockCallbacks, seedSession } from './block.test-util.ts'

const mounted: TestRoot[] = []
afterEach(() => unmountAll(mounted))

// Inline styles compared by their declarations (React writes them one by one, Solid's compiler as one
// string). `draggable` and an input's value are set as properties in Solid, which happy-dom does not
// reflect, so the value is read from the property; classes are compared without stray spaces.
function markup(host: HTMLElement) {
  for (const el of host.querySelectorAll('input')) el.setAttribute('value', el.value)
  for (const el of host.querySelectorAll('[class]')) {
    el.setAttribute('class', (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).join(' '))
  }
  const probe = document.createElement('div')
  for (const el of host.querySelectorAll<HTMLElement>('[style]')) {
    probe.style.cssText = el.getAttribute('style') ?? ''
    const decls = probe.style.cssText
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .sort()
    el.setAttribute('style', decls.join('; '))
  }
  for (const el of host.querySelectorAll('[draggable]')) el.removeAttribute('draggable')
  return withoutIcons(host).replace(/(id|aria-describedby)="[^"]*"/g, '$1="opts"')
}

function same(
  entries: ActiveEntry[],
  patch: Partial<AppState> = {},
  extra: Partial<ExerciseBlockProps> = {},
  ui: Partial<UIState> = {},
) {
  const props: ExerciseBlockProps = { ...blockCallbacks(0), entryIdx: 0, ...extra }
  seedSession(entries, { gifSize: 'off', ...patch })
  useUI.setState(ui)
  const react = markup(drawInto(mounted, createElement(ReactBlock, props)))
  const solid = markup(drawInto(mounted, () => <SolidBlock {...props} />))
  expect(react.length).toBeGreaterThan(100)
  if (solid !== react) {
    let k = 0
    while (k < react.length && react[k] === solid[k]) k++
    expect(solid.slice(Math.max(0, k - 200), k + 300)).toBe(react.slice(Math.max(0, k - 200), k + 300))
  }
  return solid
}

const SQUAT = '0043' // barbell full squat
const LUNGE = '0054' // barbell lunge, here per side
const BIKE = '2138' // stationary bike, cardio
const HOLD = '1001' // a hold

describe('the exercise block, React and Solid', () => {
  it('straight sets: warm-ups, a done set, notes, the plan and last time, plates and a Max set', () => {
    const out = same(
      [
        {
          id: SQUAT,
          note: 'Felt strong',
          target: { sets: 3, reps: 5, note: 'Brace hard' },
          planned: { sets: 2, reps: 5 },
          sets: [
            { w: 45, r: 5, done: true, phase: 'warmup' },
            { w: 95, r: 3, phase: 'warmup' },
            { w: 135, r: 5, done: true, tag: 'blue', note: 'Easy' },
            { w: 145, r: 5 },
            { w: 145, r: 0, max: true },
          ],
        },
      ],
      {
        unit: 'lb',
        plates: { lb: { 45: 2, 25: 2, 10: 2, 5: 2 } },
        workouts: [
          {
            id: 'w1',
            d: '2026-11-30',
            name: 'Legs',
            entries: [
              {
                id: SQUAT,
                sets: [
                  { w: 135, r: 5, done: true },
                  { w: 140, r: 5, done: true },
                ],
              },
            ],
          },
        ],
      },
    )
    expect(out).toContain('Warm-up')
    expect(out).toContain('Plan: ')
    expect(out).toContain('Max: as many reps as you can')
    expect(out).toContain('class="plateline"')
    expect(out).toContain('class="refline small dim"')
  })

  it('per-side sets with drops and an effort column, steppers and shortcuts on', () => {
    const side = (w: number, r: number, done = false) => ({ w, r, done })
    const out = same(
      [
        {
          id: LUNGE,
          target: { sets: 2, reps: 16, side: true },
          sets: [
            { w: 40, r: 16, sides: { L: { ...side(40, 8, true), rir: 2 }, R: side(40, 8) } },
            {
              w: 40,
              r: 16,
              type: 'dropset',
              sides: { L: { ...side(40, 8), type: 'dropset', drops: [{ w: 30, r: 6 }] }, R: side(40, 8) },
            },
          ],
        },
      ],
      { effort: 'rir', wc: { steppers: true, setShortcuts: true, pairButtons: true } },
      { onPairPrev: () => {}, onPairNext: null },
    )
    expect(out).toContain('effcell')
    expect(out).toContain('Drop 1')
    expect(out).toContain('Make superset with previous')
  })

  it('a straight set with drops and a cluster set with mini-sets', () => {
    const out = same(
      [
        {
          id: SQUAT,
          target: { sets: 2, reps: 8 },
          sets: [
            {
              w: 100,
              r: 8,
              type: 'dropset',
              drops: [
                { w: 80, r: 6 },
                { w: 60, r: 6 },
              ],
            },
            { w: 100, r: 3, type: 'restpause', clusters: [{ r: 3, restSec: 15 }], cluster: true },
          ],
        },
      ],
      { wc: { setShortcuts: true } },
    )
    expect(out).toContain('Drop 2')
    expect(out).toContain('Mini-set 1')
  })

  it('a timed per-side hold, swiped as one set, with the swipe hint', () => {
    const out = same(
      [
        {
          id: HOLD,
          target: { mode: 'time', sets: 1, sec: 30, side: true },
          sets: [
            { sec: 30, w: 0, side: 'L' },
            { sec: 30, w: 0, side: 'R' },
          ],
        },
      ],
      { wc: { swipeSets: true } },
      {},
      { swipeHint: { idx: 0, i: 0, id: 1 } },
    )
    expect(out).toContain('Psst: swipe a set.')
    expect(out.match(/class="swrow\b/g)).toHaveLength(1)
    expect(out).toContain('setgo')
  })

  it('cardio with its effort chip and the speed or distance switch', () => {
    const out = same([{ id: BIKE, target: { sets: 1 }, sets: [{ min: 20, speed: 18, rpe: 6 }] }])
    expect(out).toContain('cardio-eff-line')
    expect(out).toContain('hd-swap')
  })

  it('the compact view: the still, the plan line and the sets only', () => {
    same(
      [
        {
          id: SQUAT,
          noProg: true,
          target: { sets: 2, reps: 5 },
          planned: { sets: 2, reps: 5 },
          sets: [{ w: 60, r: 5 }],
        },
      ],
      { gifSize: 'mini' },
      { dense: true, compact: true },
    )
  })
})
