import { legacyProfileFixture } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { TestRouter } from '../router/testing.tsx'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { useStore, DEF } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import ProgressPhotos from './ProgressPhotos.tsx'
import { isoOf } from '../lib/format.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

/* #949/#950: the gallery's line on top, the chart, the month grid with a date on every photo, and
   picking up to nine for a comparison. */
const ref = (n: number): import('../lib/domain-types.ts').MediaRef => ({
  kind: 'image',
  hash: String(n).padStart(64, '0'),
  mime: 'image/jpeg',
  size: 10,
  width: 3,
  height: 4,
  at: 1,
})
const ago = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return isoOf(d)
}

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  localStorage.clear()
  const dayPhotos: NonNullable<import('../lib/domain-types.ts').AppState['dayPhotos']> = {}
  for (let i = 1; i <= 11; i++) dayPhotos[ref(i).hash] = { d: ago(3 + i * 9), m: ref(i), _ts: 1 }
  useStore.setState({ S: legacyProfileFixture({ ...structuredClone(DEF), workouts: [], dayPhotos }), user: null, ready: true })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() =>
    root.render(
      <TestRouter>
        <ProgressPhotos />
      </TestRouter>,
    ),
  )
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  useUI.getState().closeAll?.()
})
const btn = (label: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === label || b.getAttribute('aria-label') === label)

describe('progress-photo gallery', () => {
  it('says how long since the last photo, draws the chart, and cuts the grid into months', () => {
    expect(requiredTestValue(host.querySelector('.pp-nudge')).textContent).toContain('Last photo: 12 days ago.')
    expect(host.textContent).toContain('Photo days (last 12 months)')
    expect(host.querySelectorAll<HTMLElement>('.pp-tile')).toHaveLength(11)
    expect(host.querySelectorAll<HTMLElement>('.pp-tile .pp-tile-date')).toHaveLength(11)
    expect(host.querySelectorAll<HTMLElement>('.pp-month').length).toBeGreaterThanOrEqual(3)
    expect(btn('Take photo')).toBeTruthy()
    expect(btn('Add photos')).toBeTruthy()
  })
  it('picks up to nine to compare, numbered in tap order', () => {
    void act(() => requiredTestValue(btn('Compare')).click())
    const tiles = [...host.querySelectorAll<HTMLElement>('.pp-tile')]
    void act(() => tiles[0].click())
    expect(host.querySelector('.pp-cta')).toBeNull()
    for (let i = 1; i < 10; i++) void act(() => tiles[i].click())
    expect(host.querySelectorAll<HTMLElement>('.pp-selected')).toHaveLength(9)
    expect(requiredTestValue(tiles[0].querySelector('.pp-check')).textContent).toBe('1')
    expect(useUI.getState().toastMsg).toBe('Up to 9 photos at once.')
    void act(() => requiredTestValue(btn('Compare 9 photos')).click())
    expect(requiredTestValue(useUI.getState().sheets.at(-1)).kind).toBe('viewer')
  })
})
