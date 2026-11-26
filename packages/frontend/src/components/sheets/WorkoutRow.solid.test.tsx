/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid workout row and noted-day row (the React ones: sheets.workout-media.test.tsx): the line
// under the name, the media badge with its name, the PR count, and a tap.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { MediaRef, Workout } from '../../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import WorkoutRow from './WorkoutRow.solid.tsx'
import DayNoteRow from './DayNoteRow.solid.tsx'

const mounted: TestRoot[] = []
const draw = (view: () => import('solid-js').Element) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}
const hex = (n: number) => n.toString(16).padStart(2, '0').repeat(32)
const poster = (n: number) => ({ hash: hex(n + 100), mime: 'image/webp', size: 2000, width: 480, height: 270 })
const refOf = (n: number, kind = 'image'): MediaRef =>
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
        poster: poster(n),
        at: 1727000000000,
      }
    : {
        kind: 'image',
        hash: hex(n),
        mime: 'image/webp',
        size: 200000,
        width: 1600,
        height: 1200,
        poster: poster(n),
        at: 1727000000000,
      }
const workout = (extra: Partial<Workout> = {}): Workout => ({
  id: 'w1',
  d: '2026-09-14',
  start: 0,
  end: 45 * 60 * 1000,
  name: 'Push',
  entries: [{ id: '0025', sets: [{ w: 60, r: 5, done: true }] }],
  ...extra,
})

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState({ S: { ...JSON.parse(JSON.stringify(DEF)), unit: 'kg' }, user: null })
  document.body.innerHTML = ''
})
afterEach(() =>
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  }),
)

describe('workout row (Solid)', () => {
  it('says the date, length, sets and volume, and taps through', () => {
    const tap = vi.fn()
    const host = draw(() => <WorkoutRow w={workout()} onClick={tap} />)
    expect(host.querySelector('.tt')!.textContent).toBe('Push')
    const line = host.querySelector('.ss')!.textContent
    expect(line).toContain('1 set')
    expect(line).toContain(' · ')
    expect(host.querySelector('.wrow-media')).toBeNull()
    expect(host.querySelector('.pr')).toBeNull()
    interact(() => host.querySelector<HTMLElement>('.item')!.click())
    expect(tap).toHaveBeenCalledOnce()
  })

  it('shows how many photos and videos a workout has, and its PRs', () => {
    const w = workout({
      media: [refOf(1), refOf(2, 'video'), { hash: 'bad' } as MediaRef],
      prs: ['a', 'b'] as Workout['prs'],
    })
    const host = draw(() => <WorkoutRow w={w} />)
    const badge = host.querySelector('.wrow-media')!
    expect(badge.textContent).toBe('2')
    expect(badge.getAttribute('aria-label')).toBe('2 photos or videos')
    expect(host.querySelector('.pr')!.textContent).toBe('2 PR')
  })
})

describe('noted day row (Solid)', () => {
  it('shows the note and opens it', () => {
    const host = draw(() => <DayNoteRow iso="2026-09-14" note={{ tag: 'sick', text: 'Flu' }} />)
    expect(host.querySelector('.tt')!.textContent).toBe('Sick')
    expect(host.querySelector('.ss')!.textContent).toContain('Flu')
    interact(() => host.querySelector<HTMLElement>('.day-note-row')!.click())
    expect(useUI.getState().sheets).toHaveLength(1)
  })
})
