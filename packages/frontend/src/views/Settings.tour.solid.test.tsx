/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Settings → About & updates → Tutorials: the app tour from the top (Show the tour again) and the
// four tutorials, from anywhere, but not over a running workout (the tour's practice session and
// the tutorials' copies would stand in for the real one).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import AboutPage from './settings/AboutPage.solid.tsx'
import { setSettingsProfile } from './settings/profile-fixture.test-util.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { tourState, closeTour, markTourDone, markTutorialDone } from '../lib/tour.ts'
import { searchSettings } from './settings-pages.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const toast = vi.fn()
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  setSettingsProfile({ unit: 'kg', restSec: 90, workouts: [], routines: [], exWeights: {}, active: null })
  useUI.setState({ toast })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  closeTour()
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  closeTour()
  localStorage.clear()
})

const row = (title = 'Show the tour again') =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )

describe('Settings: Show the tour again', () => {
  it('starts the tour from the top, also after it was seen', () => {
    markTourDone()
    interact(() => root.render(() => <AboutPage />))
    interact(() => requiredTestValue(row()).click())
    expect(tourState()).toEqual({ kind: 'run', at: null })
  })
  it('waits for a running workout to end', () => {
    useStore.getState().S.active = { id: 'a', entries: [] }
    interact(() => root.render(() => <AboutPage />))
    interact(() => requiredTestValue(row()).click())
    expect(tourState()).toBe(null)
    expect(toast).toHaveBeenCalledWith('Finish your workout first, then the tour is all yours.')
  })
})

describe('Settings: Tutorials', () => {
  it('lists the tour and the four tutorials together, under one heading', () => {
    interact(() => root.render(() => <AboutPage />))
    const sect = [...host.querySelectorAll<HTMLElement>('.sect')].find((x) => x.textContent.includes('Tutorials'))
    expect([...requiredTestValue(sect).querySelectorAll<HTMLElement>('.lrow-t')].map((x) => x.textContent)).toEqual([
      'Show the tour again',
      'Build your first plan',
      'Create your own exercise',
      'Edit your data',
      'Export & import',
    ])
  })
  it('each runs its own tutorial, and one seen to the end says Done', () => {
    markTutorialDone('edit')
    interact(() => root.render(() => <AboutPage />))
    expect(requiredTestValue(row('Edit your data')).textContent).toContain('Done')
    expect(requiredTestValue(row('Build your first plan')).textContent).not.toContain('Done')
    interact(() => requiredTestValue(row('Build your first plan')).click())
    expect(tourState()).toEqual({ kind: 'run', at: null, flow: 'plan' })
    closeTour()
    interact(() => requiredTestValue(row('Export & import')).click())
    expect(tourState()).toEqual({ kind: 'run', at: null, flow: 'backup' })
  })
  it('a tutorial waits for a running workout too', () => {
    useStore.getState().S.active = { id: 'a', entries: [] }
    interact(() => root.render(() => <AboutPage />))
    interact(() => requiredTestValue(row('Create your own exercise')).click())
    expect(tourState()).toBe(null)
  })
  it('the search still finds the tour by its old name, and the tutorials by theirs', () => {
    const ctx = {}
    expect(
      searchSettings('Show the tour again', ctx).some((h) => h.title === 'Show the tour again' && h.page === 'about'),
    ).toBe(true)
    expect(searchSettings('tour', ctx).some((h) => h.title === 'Show the tour again')).toBe(true)
    expect(searchSettings('tutorial', ctx).map((h) => h.title)).toEqual(
      expect.arrayContaining(['Show the tour again', 'Build your first plan', 'Edit your data', 'Export & import']),
    )
  })
})
