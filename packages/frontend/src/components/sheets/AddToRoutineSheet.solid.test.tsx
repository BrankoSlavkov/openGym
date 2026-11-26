/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Add an exercise to a routine: pick one (tagged when the exercise is already in it) or a new one,
// then the exercise config saves it there; a new routine opens in the plan.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXIDX } from '../../lib/exercises.ts'
import type { Routine } from '../../lib/domain-types.ts'
import type { SlotCfg } from '../../lib/history.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

type Save = (cfg: SlotCfg) => void
const config = vi.hoisted(() => vi.fn())
const go = vi.hoisted(() => vi.fn())
vi.mock('./shared/react-sheet-parts.ts', async (load) => ({
  ...(await load<typeof import('./shared/react-sheet-parts.ts')>()),
  exConfigSheet: config,
}))
vi.mock('../../lib/nav.ts', async (load) => ({ ...(await load<typeof import('../../lib/nav.ts')>()), nav: go }))
const { addToRoutineSheet } = await import('./AddToRoutineSheet.solid.tsx')

const SQUAT = EXIDX['0043']
const mounted: TestRoot[] = []
const rowFor = (host: HTMLDivElement, name: string) =>
  [...host.querySelectorAll<HTMLElement>('.item')].find((el) => el.querySelector('.tt')?.textContent === name)!
const routines = (): Routine[] => [
  { id: 'legs', name: 'Legs', ex: [{ id: '0043' }] },
  { id: 'push', name: 'Push', ex: [] },
]
const savedWith = (): Save => config.mock.calls.at(-1)![2]

beforeEach(() => {
  config.mockReset()
  go.mockReset()
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), routines: routines() }, user: null })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('add to routine', () => {
  it('lists the routines, tags the one it is already in, and adds it to a picked one', () => {
    addToRoutineSheet(SQUAT)
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toContain('Add “')
    expect(rowFor(host, 'Legs').textContent).toContain('already in')
    expect(rowFor(host, 'Push').textContent).not.toContain('already in')
    interact(() => rowFor(host, 'Push').click())
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(config).toHaveBeenCalledOnce()
    expect(config.mock.calls[0][4]).toMatchObject({ id: 'push' })
    interact(() => savedWith()({ sets: 3, reps: 5 }))
    expect(useStore.getState().S.routines[1].ex).toEqual([{ sets: 3, reps: 5, id: '0043' }])
    expect(useUI.getState().toastMsg).toContain('added to Push')
    expect(go).not.toHaveBeenCalled()
  })

  it('makes a new routine with it and opens that routine', () => {
    addToRoutineSheet(SQUAT)
    const host = mountTopSheet(mounted)
    interact(() => rowFor(host, 'New routine').click())
    expect(config.mock.calls[0][4]).toBe(null)
    interact(() => savedWith()({ sets: 3 }))
    const made = useStore.getState().S.routines.at(-1)!
    expect(made.name).toBe('New routine')
    expect(made.ex).toEqual([{ sets: 3, id: '0043' }])
    expect(go).toHaveBeenCalledWith('/plan/r/' + made.id)
  })
})
