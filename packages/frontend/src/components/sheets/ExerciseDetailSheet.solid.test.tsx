/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The exercise detail sheet: the star (issue #6), the tags (#359), a long name, what a dumbbell
// weight means (#474), and a custom exercise stored without its flag (#378 / #358) still offering
// Edit and Delete. (Moved from sheets.favourites, sheets.library-qa, sheets.dbload and
// sheets.custom-edit tests; their React sheets' cases stay there.)
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { EXDB, EXIDX, registerCustom } from '../../lib/exercises.ts'
import type { CustomExercise } from '../../lib/domain-types.ts'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { bindUI } from '../ui.tsx'
import { interact, type TestRoot } from '../../test-mount.ts'
import { exerciseDetailSheet } from './ExerciseDetailSheet.solid.tsx'
import { detailTags } from './detail/detail-tags.ts'
import { buttonIn, mountAnySheet, unmountAll } from './top-sheet.test-util.ts'

bindUI(useUI)
const mounted: TestRoot[] = []
const S = () => useStore.getState().S
const renderTop = () => mountAnySheet(mounted)
const starOf = (host: HTMLDivElement) => host.querySelector<HTMLElement>('.fav-btn')!
const segButton = (host: HTMLDivElement, text: string) =>
  [...host.querySelectorAll<HTMLElement>('.seg button')].find((b) => b.textContent.trim() === text)!
const buttons = (host: HTMLDivElement) => [...host.querySelectorAll('button')].map((b) => b.textContent.trim())
const click = (host: HTMLDivElement, text: string) => {
  const el = buttonIn(host, text)
  if (!el) throw new Error(`nothing with text "${text}"`)
  interact(() => el.click())
}

beforeEach(() => {
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  useStore.setState({ S: { ...structuredClone(DEF), unit: 'kg' }, user: null, config: null })
  registerCustom([])
  document.body.innerHTML = ''
})
afterEach(() => {
  unmountAll(mounted)
  registerCustom([])
})

describe('exercise detail star', () => {
  it('adds and removes the exercise from favourites with a toast', () => {
    const ex = EXDB[0]
    exerciseDetailSheet(ex)
    const host = renderTop()
    expect(starOf(host).getAttribute('aria-label')).toBe('Add to favourites')
    interact(() => starOf(host).click())
    expect(S().favEx).toEqual([ex.id])
    expect(useUI.getState().toastMsg).toBe('Added to favourites')
    expect(starOf(host).getAttribute('aria-label')).toBe('Remove from favourites')
    expect(starOf(host).getAttribute('aria-pressed')).toBe('true')
    interact(() => starOf(host).click())
    expect(S().favEx).toEqual([])
    expect(useUI.getState().toastMsg).toBe('Removed from favourites')
  })

  it('tolerates a profile written before the field existed', () => {
    useStore.setState((s) => {
      const next = { ...s.S }
      Reflect.deleteProperty(next, 'favEx')
      return { S: next }
    })
    exerciseDetailSheet(EXDB[0])
    const host = renderTop()
    interact(() => starOf(host).click())
    expect(S().favEx).toEqual([EXDB[0].id])
  })
})

describe('the exercise detail sheet', () => {
  it('does not tag a muscle the exercise gets no credit for', () => {
    const bench = EXIDX['0025']
    expect(bench.muscleWeights!.biceps).toBe(0)
    exerciseDetailSheet(bench)
    const tags = [...renderTop().querySelectorAll<HTMLElement>('.tag')].map((t) => t.textContent.trim())
    expect(tags).toEqual(expect.arrayContaining(['Triceps 22%']))
    expect(tags).not.toContain('Biceps')
  })

  it('lets a long name wrap instead of pushing the star out', () => {
    exerciseDetailSheet(EXIDX['0025'])
    expect(renderTop().querySelector<HTMLElement>('h3')!.classList.contains('exdetail-name')).toBe(true)
  })

  it('opens and folds the muscles behind "Other"', () => {
    const ex = EXDB.find((e) => detailTags(e).some((t) => t.other))!
    exerciseDetailSheet(ex)
    const host = renderTop()
    const other = [...host.querySelectorAll<HTMLElement>('button.tag')].find((b) => b.textContent.startsWith('Other'))!
    expect(host.querySelectorAll('.tag.dim')).toHaveLength(0)
    interact(() => other.click())
    expect(host.querySelectorAll('.tag.dim').length).toBeGreaterThan(0)
    interact(() => host.querySelector<HTMLElement>('button.tag[aria-label="Close"]')!.click())
    expect(host.querySelectorAll('.tag.dim')).toHaveLength(0)
  })

  it('shows the estimated 1RM calculator for a lift, not for cardio', () => {
    exerciseDetailSheet(EXIDX['0025'])
    const host = renderTop()
    expect(host.textContent).toContain('Estimated 1RM')
    expect(host.textContent).toContain('formula: calculated from one set, not a tested max.')
    const cardio = EXDB.find((e) => e.bp === 'cardio')!
    exerciseDetailSheet(cardio)
    expect(renderTop().textContent).not.toContain('Estimated 1RM')
  })
})

describe('weight means', () => {
  const BENCH = EXIDX['0289'] // dumbbell bench press
  const SQUAT = EXIDX['0043'] // barbell

  it('the detail sheet sets the exercise default, stamped, and shows As entered until then', () => {
    exerciseDetailSheet(BENCH)
    const host = renderTop()
    expect(host.textContent).toContain('Weight means')
    expect(segButton(host, 'As entered').classList.contains('on')).toBe(true)
    expect(host.textContent).toContain('Counted as you type it, the way it always was.')
    interact(() => segButton(host, 'Each').click())
    expect(S().dbLoad[BENCH.id]).toEqual({ mode: 'each', _ts: expect.any(Number) })
    expect(host.textContent).toContain('Volume counts both.')
    interact(() => segButton(host, 'As entered').click())
    expect(S().dbLoad[BENCH.id]).toEqual({ mode: null, _ts: expect.any(Number) })
  })

  it('is not offered for a barbell', () => {
    exerciseDetailSheet(SQUAT)
    expect(renderTop().textContent).not.toContain('Weight means')
  })
})

describe('a custom exercise stored without the flag', () => {
  // Exactly what a pre-1.3.8 plan import stored: no flag, no equipment.
  const legacy = (): CustomExercise => ({ id: 'cx1', n: 'My row', bp: 'back' }) as CustomExercise
  function seed(ex: CustomExercise, extra = {}) {
    useStore.setState((s) => ({ S: { ...s.S, customEx: [ex], ...extra } }))
    registerCustom([ex])
  }

  it('its sheet offers Edit and Delete', () => {
    const ex = legacy()
    seed(ex)
    exerciseDetailSheet(ex)
    // Delete is the red row at the end of the sheet since 1.4.5 (P6)
    expect(buttons(renderTop())).toEqual(expect.arrayContaining(['Edit', 'Delete exercise']))
  })

  it('Edit opens the form filled in with it', () => {
    const ex = legacy()
    seed(ex)
    exerciseDetailSheet(ex)
    click(renderTop(), 'Edit')
    const form = renderTop()
    expect(form.textContent).toContain('Edit custom exercise')
    expect(form.querySelector<HTMLInputElement>('input.input')!.value).toBe('My row')
    expect(form.querySelector<HTMLElement>('.chip.on')!.textContent).toBe('back')
  })

  it('Delete takes it out of the routines and keeps the name in history', () => {
    const ex = legacy()
    seed(ex, {
      routines: [
        {
          id: 'r1',
          name: 'A',
          ex: [
            { id: 'cx1', sets: 3, reps: 8, weight: 40 },
            { id: '0027', sets: 3, reps: 8, w: 40 },
          ],
        },
      ],
      workouts: [{ d: '2026-09-01', entries: [{ id: 'cx1', sets: [{ r: 8, w: 40, done: true }] }] }],
    })
    exerciseDetailSheet(ex)
    // a red row at the end of the sheet since 1.4.5 (P6), still with its confirmation
    click(renderTop(), 'Delete exercise')
    click(renderTop(), 'Delete') // the confirmation
    expect(S().customEx).toEqual([])
    expect(S().routines[0].ex.map((e) => e.id)).toEqual(['0027'])
    expect(S().workouts[0].entries![0].n).toBe('My row')
  })
})
