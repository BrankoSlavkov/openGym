/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid exercise block around its rows (migration-plan.md, E3a): the header (ExerciseHeader), the
// lines between the name and the sets (ExerciseInfo, PlanLine, RefLine, LadderNext), the sets card
// (SetsCard, SetItem, SetSwipe) and what a tap on each writes or opens.
import { afterEach, beforeAll, describe, expect, it } from 'vite-plus/test'
import type { ActiveEntry, AppState } from '../../lib/domain-types.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { requiredTestValue } from '../../test-required.ts'
import { loadSolidSheets } from '../../components/sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'
import { drawInto } from '../../components/workout-pieces/draw.test-util.ts'
import { video } from '../../components/set-video/set-video.test-util.ts'
import ExerciseBlock from './ExerciseBlock.solid.tsx'
import type { ExerciseBlockProps } from './block-ctx.ts'
import { blockCallbacks, seedSession } from './block.test-util.ts'

const SQUAT = '0043' // barbell full squat
const BENCH = '0025' // barbell bench press
const BIKE = '2138' // stationary bike, cardio

const mounted: TestRoot[] = []
beforeAll(() => loadSolidSheets())
afterEach(() => unmountAll(mounted))

const squat = (extra: Partial<ActiveEntry> = {}): ActiveEntry => ({
  id: SQUAT,
  target: { sets: 2, reps: 5 },
  sets: [
    { w: 60, r: 5 },
    { w: 60, r: 5 },
  ],
  ...extra,
})
function draw(entries: ActiveEntry[], patch: Partial<AppState> = {}, extra: Partial<ExerciseBlockProps> = {}) {
  seedSession(entries, { gifSize: 'off', ...patch })
  const props: ExerciseBlockProps = { ...blockCallbacks(0), entryIdx: 0, ...extra }
  return { host: drawInto(mounted, () => <ExerciseBlock {...props} />), props }
}
const tap = (el: Element | null | undefined) => interact(() => requiredTestValue(el as HTMLElement | null).click())
const label = (host: ParentNode, name: string) => host.querySelector<HTMLElement>(`[aria-label="${name}"]`)
const menuRow = (sheet: ParentNode, text: string) =>
  [...sheet.querySelectorAll<HTMLElement>('.menu-item')].find((x) => x.textContent?.includes(text))

describe('the header', () => {
  it('names the exercise; ⋯ opens its menu, whose rows reach the block', () => {
    const { host, props } = draw([squat()])
    expect(host.querySelector('.exhd')?.textContent).toContain('barbell full squat')
    // No note yet: only the ⋯.
    expect(label(host, 'Note')).toBeNull()
    tap(label(host, 'More'))
    const sheet = mountTopSheet(mounted)
    expect(sheet.textContent).toContain('barbell full squat')
    tap(menuRow(sheet, 'Swap exercise'))
    expect(props.onSwap).toHaveBeenCalledOnce()
  })

  it('a note shows its button, which opens the note sheet', () => {
    const { host } = draw([squat({ note: 'Knees out' })])
    const note = requiredTestValue(label(host, 'Note'))
    expect(note.title).toBe('Note')
    tap(note)
    expect(useUI.getState().sheets).toHaveLength(1)
  })

  it('kept out of progression: the line, and Undo', () => {
    const { host, props } = draw([squat({ noProg: true })])
    expect(host.querySelector('.noprog')?.textContent).toContain('Not counted for progression')
    tap(buttonIn(host, 'Undo'))
    expect(props.onNoProg).toHaveBeenCalledWith(false)
  })

  it('the superset buttons, when the profile shows them', () => {
    const { host, props } = draw([squat()], { wc: { pairButtons: true } }, { onPairNext: () => props.onAddSet() })
    expect(buttonIn(host, 'Make superset with previous')).toBeUndefined()
    tap(buttonIn(host, 'Make superset with next'))
    expect(props.onAddSet).toHaveBeenCalledOnce()
  })

  it('animations Small: the still beside the name, and a tap brings the full animation back', () => {
    const { host } = draw([squat()], { gifSize: 'mini' })
    tap(host.querySelector('.wthumb'))
    expect(useStore.getState().S.gifSize).toBe('full')
  })
})

describe('between the name and the sets', () => {
  it('the tags, the notes and the plan line', () => {
    const { host } = draw(
      [squat({ note: 'Today', target: { sets: 3, reps: 5, note: 'Brace' }, planned: { sets: 2, reps: 5 } })],
      { exNotes: { [SQUAT]: 'Low bar' } },
    )
    expect([...host.querySelectorAll('.tag')].map((t) => t.textContent)).toEqual(['quads', 'barbell'])
    expect([...host.querySelectorAll('.exnote')].map((t) => t.textContent)).toEqual(['Brace', 'Low bar', 'Today'])
    expect(host.querySelector('.planline')?.textContent).toBe('Plan: 2 × 5 · today 3 × 5')
  })

  it('last time, and a tap switches the profile to the best set', () => {
    const { host } = draw([squat()], {
      workouts: [
        { id: 'w1', d: '2026-11-30', name: 'Legs', entries: [{ id: SQUAT, sets: [{ w: 70, r: 5, done: true }] }] },
      ],
    })
    const line = requiredTestValue(host.querySelector<HTMLElement>('.refline'))
    expect(line.textContent).toContain('Last time (3 days ago): 70×5')
    expect(line.getAttribute('aria-label')).toContain('. Show your best set instead')
    expect(line.querySelector('time')?.getAttribute('datetime')).toBe('2026-11-30')
    tap(line)
    expect(useStore.getState().S.logRef).toBe('best')
    expect(host.querySelector('.refline')?.textContent).toContain('Best set')
  })

  it('the progression line opens the exercise settings', () => {
    const { host, props } = draw([
      squat({ plan: { policy: 'linear', kind: 'up', why: ['Last session went to plan.'] } }),
    ])
    const prog = requiredTestValue(host.querySelector<HTMLElement>('.progline'))
    expect(prog.getAttribute('aria-label')).toBe('Open exercise settings')
    expect(prog.textContent).toContain('Last session went to plan.')
    tap(prog)
    expect(props.onProgressionSettings).toHaveBeenCalledOnce()
  })

  it('the next rung of a ladder goes into the routine', () => {
    const { host } = draw([{ ...squat(), id: BENCH, rid: 'r1', plan: { kind: 'ladder', next: SQUAT } }], {
      routines: [{ id: 'r1', name: 'Push', ex: [{ id: BENCH, sets: 3, reps: 5 }] }],
    })
    const rung = requiredTestValue(host.querySelector<HTMLElement>('[data-ladder-next]'))
    expect(rung.textContent).toContain('Barbell Full Squat')
    tap(buttonIn(rung, 'Swap in routine'))
    expect(useStore.getState().S.routines[0]?.ex[0]?.id).toBe(SQUAT)
    expect(useUI.getState().toastMsg).toBe('Barbell Full Squat is in Push from next time.')
    expect(buttonIn(rung, 'Swap in routine')).toBeUndefined()
    expect(rung.querySelector('.ladder-next-ok')).not.toBeNull()
  })

  it('the compact view keeps the plan line and drops the rest', () => {
    const { host } = draw([squat({ planned: { sets: 2, reps: 5 }, note: 'Today' })], {}, { dense: true })
    expect(host.querySelector('.planline')?.textContent).toBe('Plan: 2 × 5')
    expect(host.querySelector('.exnote')).toBeNull()
    expect(host.querySelector('.tag')).toBeNull()
  })
})

describe('the sets card', () => {
  it('Add set, and with the shortcuts Remove set is off at one set', () => {
    const { host, props } = draw([squat({ sets: [{ w: 60, r: 5 }] })], { wc: { setShortcuts: true } })
    tap(buttonIn(host, 'Add set'))
    expect(props.onAddSet).toHaveBeenCalledOnce()
    expect(requiredTestValue(buttonIn(host, 'Remove set')).disabled).toBe(true)
    tap(buttonIn(host, 'Add warm-up set'))
    expect(props.onAddWarmup).toHaveBeenCalledOnce()
  })

  it('numbers each phase from one, under a Warm-up heading', () => {
    const { host } = draw([
      squat({
        sets: [
          { w: 20, r: 5, phase: 'warmup' },
          { w: 60, r: 5 },
          { w: 60, r: 5 },
        ],
      }),
    ])
    expect(host.querySelector('.setph')?.textContent).toBe('Warm-up')
    expect([...host.querySelectorAll('.setrow .n')].map((n) => n.textContent)).toEqual(['1', '1', '2'])
  })

  it('cardio: the column head switches speed and distance for the exercise', () => {
    const { host } = draw([{ id: BIKE, target: { sets: 1 }, sets: [{ min: 20, speed: 18 }] }])
    tap(label(host, 'Log distance instead'))
    expect(useStore.getState().S.cardioBy?.[BIKE]).toBe('distance')
    expect(label(host, 'Log speed instead')).not.toBeNull()
  })

  it('swipe on: each set is a swipe row, and the hint chip goes on a tap', () => {
    useUI.setState({ swipeHint: { idx: 0, i: 0, id: 1 } })
    const { host } = draw([squat()], { wc: { swipeSets: true } })
    useUI.setState({ swipeHint: { idx: 0, i: 0, id: 1 } })
    interact(() => {})
    expect(host.querySelectorAll('.swrow')).toHaveLength(2)
    expect(label(host, 'Set 1: Delete')).not.toBeNull()
    expect(label(host, 'Set 2: Copy set')).not.toBeNull()
    tap(host.querySelector('.swhint button'))
    expect(useUI.getState().swipeHint).toBeNull()
    expect(host.querySelector('.swhint')).toBeNull()
  })

  it('a set’s note line opens its note sheet', () => {
    const { host } = draw([squat({ sets: [{ w: 60, r: 5, note: 'Grip slipped' }] })])
    const line = requiredTestValue(label(host, 'Edit note: Grip slipped'))
    expect(line.textContent).toBe('Grip slipped')
    tap(line)
    expect(useUI.getState().sheets).toHaveLength(1)
  })

  it('a set’s video: the badge opens the player under it, and a new row closes it', () => {
    const { host } = draw([
      squat({
        sets: [
          { w: 60, r: 5, done: true, media: [video(1)] },
          { w: 60, r: 5 },
        ],
      }),
    ])
    const badge = requiredTestValue(host.querySelector<HTMLElement>('.fv-badge'))
    expect(badge.getAttribute('aria-expanded')).toBe('false')
    tap(badge)
    expect(badge.getAttribute('aria-expanded')).toBe('true')
    useStore.getState().update((s) => {
      s.active?.entries[0]?.sets?.push({ w: 60, r: 5 })
    })
    interact(() => {})
    expect(badge.getAttribute('aria-expanded')).toBe('false')
  })
})
