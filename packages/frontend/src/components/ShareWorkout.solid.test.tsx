/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// The workout share sheet (1.4.5): templates, the element switches kept with the profile, and
// the photo picker that only ever offers the workout's own pictures.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { hiddenOf, workoutPhotos, readSharePref } from './share-workout.ts'
import { loadSolidSheets, shareWorkoutSheet } from './sheets/solid-sheets-lazy.ts'
import { mountTopSheet } from './sheets/top-sheet.test-util.ts'
import { useUI } from '../store/useUI.ts'
import { interact, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
beforeAll(() => loadSolidSheets())
const hash = (c: string) => c.repeat(64)
const w = {
  id: 'w1',
  d: '2026-11-05',
  start: 0,
  end: 3600e3,
  name: 'Legs',
  entries: [{ id: 'c-squat', n: 'Squat', target: { mode: 'reps' }, sets: [{ w: 100, r: 5, done: true }] }],
  media: [
    { hash: hash('a'), kind: 'image', mime: 'image/jpeg', size: 1000, width: 10, height: 10, at: 1 },
    {
      hash: hash('b'),
      kind: 'video',
      mime: 'video/mp4',
      size: 2000,
      width: 10,
      height: 10,
      at: 2,
      poster: { hash: hash('c'), mime: 'image/webp', size: 100, width: 10, height: 10 },
    },
  ],
} satisfies Parameters<typeof workoutPhotos>[0]

beforeEach(() => {
  try {
    localStorage.clear()
  } catch {
    /* none */
  }
  useUI.setState({ sheets: [] })
  const S = structuredClone(DEF)
  Object.assign(S, { unit: 'kg', workouts: [w], routines: [] })
  useStore.setState({ S, user: null })
})
afterEach(() => {
  interact(() => mounted.splice(0).forEach((root) => root.unmount()))
})

const render = () => {
  shareWorkoutSheet(w)
  return mountTopSheet(mounted)
}
const button = (el: HTMLDivElement, text: string) =>
  [...el.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

describe('ShareWorkout', () => {
  it('offers the four templates and remembers the one picked', () => {
    const el = render()
    for (const name of ['Classic', 'Photo', 'Lifts', 'Sticker']) expect(button(el, name)).toBeTruthy()
    interact(() => requiredTestValue(button(el, 'Sticker')).click())
    expect(readSharePref().template).toBe('sticker')
    // A sticker has no size and no page: those controls go.
    expect(button(el, 'Story 9:16')).toBeFalsy()
  })

  it('keeps the element switches with the profile', () => {
    const el = render()
    interact(() => requiredTestValue(button(el, 'Volume')).click())
    expect(useStore.getState().S.shareHide).toEqual(['volume'])
    interact(() => requiredTestValue(button(el, 'Volume')).click())
    expect(useStore.getState().S.shareHide).toEqual([])
    expect(button(el, 'Heart rate')).toBeFalsy() // nothing measured, nothing to switch
  })

  it('offers the workout photos and the gallery, nothing else', () => {
    const el = render()
    interact(() => requiredTestValue(button(el, 'Photo')).click())
    expect(el.querySelectorAll<HTMLElement>('.sharew-thumb')).toHaveLength(2)
    expect(button(el, 'Choose photo')).toBeTruthy()
    expect(button(el, 'Take photo')).toBeTruthy()
    expect(el.querySelector<HTMLInputElement>('input[capture="environment"]')).toBeTruthy()
  })
})

describe('helpers', () => {
  it('reads the old muscle map switch as a hidden element', () => {
    expect(hiddenOf({ shareMap: false })).toEqual(['map'])
    expect(hiddenOf({ shareHide: ['logo', 3] } as unknown as Parameters<typeof hiddenOf>[0])).toEqual(['logo'])
  })
  it('takes a photo itself, or the poster of a video, and only from the workout record', () => {
    expect(workoutPhotos(w).map((p) => p.key)).toEqual([hash('a'), hash('c')])
    expect(workoutPhotos({ entries: [{ id: '0001' }] })).toEqual([])
  })
})

describe('canvas preview', () => {
  const calls: unknown[][] = []
  let frame: FrameRequestCallback | undefined
  beforeEach(() => {
    calls.length = 0
    const ctx = new Proxy(
      {},
      {
        get: (_target, key) => {
          if (key === 'measureText') return (value: string) => ({ width: value.length * 20 })
          if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({ addColorStop() {} })
          return (...args: unknown[]) => calls.push([key, ...args])
        },
      },
    ) as CanvasRenderingContext2D
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      frame = fn
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    vi.stubGlobal('Path2D', class {})
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  const paint = () => {
    calls.length = 0
    interact(() => frame?.(0))
    return calls.filter(([method]) =>
      ['fillText', 'clearRect', 'fillRect', 'roundRect', 'scale'].includes(String(method)),
    )
  }

  it('paints the same copy and geometry for all four templates', () => {
    const el = render()
    const drawings = ['Classic', 'Photo', 'Lifts', 'Sticker'].map((name) => {
      interact(() => requiredTestValue(button(el, name)).click())
      const canvas = requiredTestValue(el.querySelector('canvas'))
      const drawing = paint()
      return [name, canvas.width, canvas.height, drawing]
    })
    // Captured from the React preview, including the Rep + Ledger wordmark and site line.
    expect(drawings.map((row) => JSON.stringify(row)).join('\n')).toMatchSnapshot()
  })

  it('redraws the streak after a day note or annual excuse cap changes', () => {
    useStore.getState().update((s) => {
      s.weekStart = 1
      s.workouts = [{ ...w, id: 'previous', d: '2026-10-22' }, w]
    })
    render()
    const text = () =>
      paint()
        .filter(([method]) => method === 'fillText')
        .map(([, line]) => line)
    expect(text()).toContain('1 week streak')
    interact(() =>
      useStore.getState().update((s) => {
        s.dayNotes = { '2026-10-29': { tag: 'sick', _ts: 1 } }
      }),
    )
    expect(text()).toContain('2 week streak')
    interact(() =>
      useStore.getState().update((s) => {
        s.streakExcuse = 0
      }),
    )
    expect(text()).toContain('1 week streak')
  })
})
