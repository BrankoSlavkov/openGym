// @vitest-environment happy-dom
// The history row's photo and video count (React WorkoutRow, still drawn by React screens). The
// photos and videos of a logged workout themselves are Solid: components/workout-media/WorkoutMedia.solid.test.tsx.
import React from 'react'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { WorkoutRow } from './sheets.tsx'
import { requiredTestValue } from './test-required.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []
const hex = (n: number) => n.toString(16).padStart(2, '0').repeat(32)
const refOf = (n: number, kind = 'image'): import('./lib/domain-types.ts').MediaRef =>
  kind === 'video'
    ? {
        kind: 'video',
        hash: hex(n),
        mime: 'video/mp4',
        size: 400000,
        width: 1280,
        height: 720,
        dur: 6,
        codec: 'avc1',
        at: 1,
      }
    : { kind: 'image', hash: hex(n), mime: 'image/webp', size: 200000, width: 1600, height: 1200, at: 1 }
const workout = (
  extra: Partial<import('./lib/domain-types.ts').Workout> = {},
): import('./lib/domain-types.ts').Workout => ({
  id: 'w1',
  d: '2026-09-15',
  start: Date.UTC(2026, 8, 15, 17),
  end: Date.UTC(2026, 8, 15, 18),
  name: 'Push',
  vol: 0,
  prs: [],
  routineIds: [],
  entries: [],
  _ts: 5,
  ...extra,
})
function render(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(el))
  return host
}
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe("a workout's photos and videos", () => {
  it('the history row shows how many a workout has', () => {
    const plain = render(<WorkoutRow w={workout()} onClick={() => {}} />)
    expect(plain.querySelector<HTMLElement>('.wrow-media')).toBeNull()
    const row = render(
      <WorkoutRow
        w={workout({
          media: [refOf(1), refOf(2, 'video'), { hash: 'bad' } as import('./lib/domain-types.ts').MediaRef],
        })}
        onClick={() => {}}
      />,
    )
    expect(requiredTestValue(row.querySelector<HTMLElement>('.wrow-media')).textContent).toBe('2')
    expect(requiredTestValue(row.querySelector<HTMLElement>('.wrow-media')).getAttribute('aria-label')).toBe(
      '2 photos or videos',
    )
  })
})
