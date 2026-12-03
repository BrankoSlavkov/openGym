/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The set rows of the Solid exercise block (migration-plan.md, E3a): what a tap on a cell, a tick, a
// drop or the set's number writes to the session. NumCell, EffortCell, SideCell, SideEffortCell,
// MiniStepper, SetDrops, SideExtras, PlainSetRow, SideRow and SetMarks, drawn inside the block.
import { afterEach, beforeAll, describe, expect, it } from 'vite-plus/test'
import type { ActiveEntry, AppState } from '../../lib/domain-types.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { useUI } from '../../store/useUI.ts'
import { requiredTestValue } from '../../test-required.ts'
import { loadSolidSheets } from '../../components/sheets/solid-sheets-lazy.ts'
import { mountTopSheet, typeInto, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'
import { drawInto } from '../../components/workout-pieces/draw.test-util.ts'
import ExerciseBlock from './ExerciseBlock.solid.tsx'
import type { ExerciseBlockProps } from './block-ctx.ts'
import { blockCallbacks, rowAt, seedSession } from './block.test-util.ts'

const SQUAT = '0043' // barbell full squat
const LUNGE = '0054' // barbell lunge, here per side

const mounted: TestRoot[] = []
beforeAll(() => loadSolidSheets())
afterEach(() => unmountAll(mounted))

function draw(entries: ActiveEntry[], patch: Partial<AppState> = {}) {
  seedSession(entries, { gifSize: 'off', ...patch })
  const props: ExerciseBlockProps = { ...blockCallbacks(0), entryIdx: 0 }
  return { host: drawInto(mounted, () => <ExerciseBlock {...props} />), props }
}
const byLabel = (host: ParentNode, label: string, tag = '') =>
  requiredTestValue(host.querySelector<HTMLElement>(`${tag}[aria-label="${label}"]`))
const field = (host: ParentNode, label: string) => byLabel(host, label, 'input') as HTMLInputElement
const tap = (el: Element) => interact(() => (el as HTMLElement).click())

describe('a straight set row', () => {
  it('steps the weight by the loads, types the reps and ticks the set', () => {
    const { host, props } = draw([{ id: SQUAT, target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5 }] }], {
      wc: { steppers: true },
    })
    tap(byLabel(host, 'Set 1: Weight (kg): Increase'))
    expect(rowAt(0, 0)?.w).toBe(65)
    tap(byLabel(host, 'Set 1: Reps: Decrease'))
    expect(rowAt(0, 0)?.r).toBe(4)
    const reps = field(host, 'Set 1: Reps')
    interact(() => typeInto(reps, '8'))
    expect(rowAt(0, 0)?.r).toBe(8)
    const tick = byLabel(host, 'Set 1 done')
    expect(tick.getAttribute('role')).toBe('checkbox')
    expect(tick.getAttribute('aria-checked')).toBe('false')
    tap(tick)
    expect(props.onToggle).toHaveBeenCalledWith(0)
    expect(rowAt(0, 0)?.done).toBe(true)
    expect(byLabel(host, 'Set 1 done').getAttribute('aria-checked')).toBe('true')
    expect(host.querySelector('.setrow')?.classList.contains('done')).toBe(true)
  })

  it('keeps the same field while the store changes under it (rows keyed by index)', () => {
    const { host } = draw([{ id: SQUAT, target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5 }] }])
    const reps = field(host, 'Set 1: Reps')
    interact(() => typeInto(reps, '7'))
    expect(field(host, 'Set 1: Reps')).toBe(reps)
  })

  it('without steppers the cells are plain fields', () => {
    const { host } = draw([{ id: SQUAT, target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5 }] }], {
      wc: { steppers: false },
    })
    expect(host.querySelector('[aria-label="Set 1: Weight (kg): Increase"]')).toBeNull()
    expect(byLabel(host, 'Set 1: Weight (kg)', 'div').classList.contains('plain')).toBe(true)
  })

  it('wears its marks: failure, colour tag and trend', () => {
    const { host } = draw([
      { id: SQUAT, target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5, failure: true, tag: 'red' }] },
    ])
    expect(host.querySelector('.n .failmark')?.textContent).toBe('F')
    const tag = requiredTestValue(host.querySelector<HTMLElement>('.n .settag'))
    expect(tag.textContent).toBe('●')
    expect(tag.getAttribute('aria-hidden')).toBe('true')
    expect(tag.style.getPropertyValue('--tag')).toBe('#ff453a')
  })
})

describe('the effort cell', () => {
  it('a rating steps on its scale; an empty one opens the picker, and a pick ticks the set', () => {
    const { host, props } = draw(
      [
        {
          id: SQUAT,
          target: { sets: 2, reps: 5 },
          sets: [
            { w: 60, r: 5, rir: 2 },
            { w: 60, r: 5 },
          ],
        },
      ],
      { effort: 'rir', wc: { steppers: true } },
    )
    const rated = byLabel(host, 'Set 1: RIR')
    expect(rated.textContent).toBe('2')
    expect(rated.parentElement?.getAttribute('style')).toContain('color')
    tap(byLabel(host, 'Set 1: RIR: Increase'))
    expect(rowAt(0, 0)?.rir).toBe(2.5)
    const empty = byLabel(host, 'Set 2: RIR')
    expect(empty.classList.contains('is-empty')).toBe(true)
    tap(empty)
    const sheet = mountTopSheet(mounted)
    const pick = requiredTestValue(sheet.querySelector<HTMLElement>('.effpick .menu-item'))
    tap(pick)
    expect(rowAt(0, 1)?.rir).not.toBeUndefined()
    expect(props.onToggle).toHaveBeenCalledWith(1)
    expect(rowAt(0, 1)?.done).toBe(true)
  })
})

describe('a per-side set', () => {
  const sided: ActiveEntry = {
    id: LUNGE,
    target: { sets: 1, reps: 16, side: true },
    sets: [{ w: 40, r: 16, sides: { L: { w: 40, r: 8, done: false }, R: { w: 40, r: 8, done: false } } }],
  }

  it('logs and ticks each side on its own', () => {
    const { host, props } = draw([sided], { wc: { steppers: true } })
    expect([...host.querySelectorAll('.sidetag')].map((x) => x.textContent)).toEqual(['L', 'R'])
    tap(byLabel(host, 'Set 1 (Left): Reps: Increase'))
    expect(rowAt(0, 0)?.sides?.L.r).toBe(9)
    expect(rowAt(0, 0)?.sides?.R.r).toBe(8)
    tap(byLabel(host, 'Set 1 (Right): Weight (kg): Increase'))
    expect(rowAt(0, 0)?.sides?.R.w).toBe(45)
    tap(byLabel(host, 'Set 1 (Left) done'))
    expect(props.onToggleSide).toHaveBeenCalledWith(0, 'L')
    expect(rowAt(0, 0)?.sides?.L.done).toBe(true)
    expect(host.querySelector('.setrow.side')?.classList.contains('done')).toBe(true)
  })

  it('a side’s rating opens the picker and ticks that side', () => {
    const { host, props } = draw([sided], { effort: 'rpe' })
    tap(byLabel(host, 'Set 1 (Right): RPE'))
    tap(requiredTestValue(mountTopSheet(mounted).querySelector<HTMLElement>('.effpick .menu-item')))
    expect(rowAt(0, 0)?.sides?.R.rpe).not.toBeUndefined()
    expect(props.onToggleSide).toHaveBeenCalledWith(0, 'R')
  })

  it('a side’s drops hang under its row and edit that side', () => {
    const withDrop = structuredClone(sided)
    const L = requiredTestValue(withDrop.sets?.[0]?.sides?.L)
    L.type = 'dropset'
    L.drops = [{ w: 30, r: 6 }]
    const { host } = draw([withDrop])
    expect(host.querySelector('.side-rows .subrow .subn')?.textContent).toBe('Drop 1')
    tap(byLabel(host, 'Set 1 (Left): Drop 1: Reps: Increase'))
    expect(rowAt(0, 0)?.sides?.L.drops?.[0]?.r).toBe(7)
    tap(byLabel(host, 'Set 1 (Left): Drop 1: Remove'))
    expect(rowAt(0, 0)?.sides?.L.drops ?? []).toHaveLength(0)
  })
})

describe('drops and bursts', () => {
  it('+ Drop adds a drop under the row, its stepper edits it and its × removes it', () => {
    const { host } = draw([{ id: SQUAT, target: { sets: 1, reps: 8 }, sets: [{ w: 100, r: 8 }] }], {
      wc: { setShortcuts: true },
    })
    tap(byLabel(host, 'Set 1: + Drop'))
    expect(rowAt(0, 0)?.drops).toHaveLength(1)
    expect(host.querySelector('.subrow .subn')?.textContent).toBe('Drop 1')
    // A drop set takes no burst on top.
    expect(host.querySelector('[aria-label="Set 1: + Burst"]')).toBeNull()
    const before = requiredTestValue(rowAt(0, 0)?.drops?.[0]?.w)
    tap(byLabel(host, 'Set 1: Drop 1: Weight (kg): Decrease'))
    expect(requiredTestValue(rowAt(0, 0)?.drops?.[0]?.w)).toBeLessThan(before)
    tap(byLabel(host, 'Set 1: Drop 1: Remove'))
    expect(rowAt(0, 0)?.drops ?? []).toHaveLength(0)
    expect(host.querySelector('.subrow')).toBeNull()
  })

  it('a cluster set names its mini-sets and adds another', () => {
    const { host } = draw(
      [
        {
          id: SQUAT,
          target: { sets: 1, reps: 3 },
          sets: [{ w: 100, r: 3, type: 'restpause', cluster: true, clusters: [{ r: 3, restSec: 15 }] }],
        },
      ],
      { wc: { setShortcuts: true } },
    )
    expect(host.querySelector('.subrow .subn')?.textContent).toBe('Mini-set 1')
    expect(host.querySelector('.subrow .dim.small')?.textContent).toBe('15s')
    tap(byLabel(host, 'Set 1: + Mini-set'))
    expect(rowAt(0, 0)?.clusters).toHaveLength(2)
  })
})

describe('the set menu', () => {
  it('opens on the set’s number and marks the set taken to failure', () => {
    const { host } = draw([{ id: SQUAT, target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5 }] }])
    tap(byLabel(host, 'Set 1'))
    const sheet = mountTopSheet(mounted)
    expect(sheet.textContent).toContain('Set 1')
    const failure = [...sheet.querySelectorAll<HTMLElement>('.menu-item')].find((x) =>
      x.textContent?.includes('Taken to failure'),
    )
    tap(requiredTestValue(failure))
    expect(rowAt(0, 0)?.failure).toBe(true)
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(host.querySelector('.n .failmark')?.textContent).toBe('F')
  })

  it('gives a set its colour tag from the tag sheet, its shape drawn in front', () => {
    const { host } = draw([{ id: SQUAT, target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5 }] }])
    tap(byLabel(host, 'Set 1'))
    let sheet = mountTopSheet(mounted)
    const more = requiredTestValue(sheet.querySelector<HTMLElement>('.menu-more'))
    tap(more)
    const tagRow = [...sheet.querySelectorAll<HTMLElement>('.menu-item')].find((x) =>
      x.textContent?.includes('Colour tag'),
    )
    tap(requiredTestValue(tagRow))
    sheet = mountTopSheet(mounted)
    const blue = [...sheet.querySelectorAll<HTMLElement>('.menu-item')].find((x) => x.textContent?.includes('Blue'))
    expect(blue?.querySelector('.settag.big')?.textContent).toBe('★')
    tap(requiredTestValue(blue))
    expect(rowAt(0, 0)?.tag).toBe('blue')
  })
})
