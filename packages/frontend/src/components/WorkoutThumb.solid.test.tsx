/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The small picture beside an exercise's name, in Solid (migration-plan.md, E1): named after the
// exercise, Expand or How to do it, and the tap handed on.
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { EXIDX } from '../lib/exercises.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { unmountAll } from './sheets/top-sheet.test-util.ts'
import { drawInto } from './workout-pieces/draw.test-util.ts'
import WorkoutThumb, { hasWorkoutMedia } from './WorkoutThumb.solid.tsx'

const mounted: TestRoot[] = []
afterEach(() => unmountAll(mounted))
const squat = EXIDX['0043']

describe('WorkoutThumb', () => {
  it('expands the animation, named after its exercise', () => {
    const expand = vi.fn()
    const host = drawInto(mounted, () => <WorkoutThumb ex={squat} onExpand={expand} sayAs="Back squat" />)
    const btn = requiredTestValue(host.querySelector<HTMLButtonElement>('button.wthumb'))
    expect(btn.getAttribute('aria-label')).toMatch(/Back squat/)
    expect(btn.getAttribute('aria-label')).toMatch(/Expand/)
    expect(btn.title).toBe('Expand')
    expect(btn.querySelector('.wthumb-x')).not.toBeNull()
    expect(btn.querySelector('.thumb')).not.toBeNull()
    interact(() => btn.click())
    expect(expand).toHaveBeenCalledOnce()
  })

  it('the compact one opens How to do it and has no expand mark', () => {
    const host = drawInto(mounted, () => <WorkoutThumb ex={squat} onExpand={() => {}} dense />)
    const btn = requiredTestValue(host.querySelector<HTMLButtonElement>('button.wthumb.dense'))
    expect(btn.title).toBe('How to do it')
    expect(btn.querySelector('.wthumb-x')).toBeNull()
  })

  it('knows which exercises have something to show', () => {
    expect(hasWorkoutMedia(null)).toBe(false)
    expect(hasWorkoutMedia({ gif: 'x.gif' })).toBe(true)
    expect(hasWorkoutMedia({ id: 'c_1', custom: true })).toBe(false)
    expect(hasWorkoutMedia({ id: 'c_1', custom: true, url: 'https://example.com/v' })).toBe(true)
  })
})
