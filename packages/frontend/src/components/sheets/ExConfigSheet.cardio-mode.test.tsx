import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// A cardio exercise can be counted in sets x reps (#678): high knees are filed under cardio in
// the catalogue, which used to lock them to Intervals, Minutes and Speed. Their settings now offer
// Cardio, Reps and Time, Cardio still the default. (Jumping jacks were the example until #717 took
// them out of cardio altogether.)
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { sheetNode } from './top-sheet.test-util.ts'
import { loadSheets } from './sheets-lazy.ts'
import { EXDB, EXIDX, type MissingExercise } from '../../lib/exercises.ts'
import { modeOf } from '../../lib/history.ts'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exConfigSheet } from '../../sheets.ts'
import type { CustomExercise, CatalogueExercise, EntryTarget } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

beforeAll(() => loadSheets())

const HIGH_KNEES = '3556'
const mounted: TestRoot[] = []
function open(ex: CustomExercise | CatalogueExercise | MissingExercise | undefined, existing?: EntryTarget) {
  useStore.setState({ S: structuredClone(DEF), user: null })
  const onSave = vi.fn()
  exConfigSheet(requiredTestValue(ex), existing, onSave, null, null)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(requiredTestValue(sheet))))
  const modes = () => [...host.querySelectorAll<HTMLElement>('.seg-range button')].map((b) => b.textContent.trim())
  const picked = () => host.querySelector<HTMLElement>('.seg-range button.on')?.textContent.trim()
  const pick = (label: string) =>
    interact(() =>
      requiredTestValue(
        [...host.querySelectorAll<HTMLElement>('.seg-range button')].find((b) => b.textContent.trim() === label),
      ).click(),
    )
  const labels = () => [...host.querySelectorAll<HTMLElement>('.stp-l')].map((l) => l.textContent.trim())
  const save = () =>
    interact(() =>
      requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')).click(),
    )
  return { modes, picked, pick, labels, save, onSave }
}

beforeEach(() => {
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('a cardio exercise logged as sets x reps (#678)', () => {
  it('high knees are cardio in the catalogue and opens on Cardio, with Reps and Time on offer', () => {
    expect(EXIDX[HIGH_KNEES].bp).toBe('cardio')
    const v = open(EXIDX[HIGH_KNEES], { sets: 1, min: 20, speed: 8 })
    expect(v.modes()).toEqual(['Cardio', 'Reps', 'Time', 'Distance'])
    expect(v.picked()).toBe('Cardio')
    expect(v.labels()).toContain('Intervals')
  })

  it('Reps gives it sets x reps, saved as a reps slot the session reads as reps', () => {
    const v = open(EXIDX[HIGH_KNEES], { sets: 1, min: 20, speed: 8 })
    void v.pick('Reps')
    expect(v.labels()).toEqual(expect.arrayContaining(['Sets', 'Reps']))
    expect(v.labels()).not.toContain('Intervals')
    v.save()
    const saved = v.onSave.mock.calls[0][0]
    // Three sets, not the one interval it came from.
    expect(saved).toMatchObject({ mode: 'reps', sets: 3, reps: 10 })
    expect(saved).not.toHaveProperty('min')
    expect(modeOf({ ...saved, id: HIGH_KNEES })).toBe('reps')
  })

  it('reopens on Reps, and going back to Cardio saves an interval again', () => {
    const v = open(EXIDX[HIGH_KNEES], { sets: 3, reps: 20, weight: 0, mode: 'reps', bodyweight: true })
    expect(v.picked()).toBe('Reps')
    void v.pick('Cardio')
    expect(v.labels()).toContain('Intervals')
    v.save()
    const saved = v.onSave.mock.calls[0][0]
    expect(saved).toMatchObject({ sets: 1, min: 20, speed: 8 })
    expect(modeOf({ ...saved, id: HIGH_KNEES })).toBe('cardio')
  })

  it('a strength exercise offers Reps, Time and Distance (carries, sleds: Reddit, #1011)', () => {
    const bench = EXDB.find((e) => e.bp === 'chest' && e.eq === 'barbell')
    const v = open(bench)
    expect(v.modes()).toEqual(['Reps', 'Time', 'Distance'])
  })

  it('a sled push opens on Distance and saves metres with its load', () => {
    const v = open(EXIDX['4428'])
    expect(v.picked()).toBe('Distance')
    expect(v.labels()).toContain('Metres')
  })
})
