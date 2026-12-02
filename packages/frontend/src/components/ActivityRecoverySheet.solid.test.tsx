/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { activitiesOf, withActivity } from '../lib/activities.ts'
import { recoverySessionsOf } from '../lib/recovery-sessions.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import { activitySheet, loadSolidSheets, recoverySheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
const hosts: HTMLDivElement[] = []
const day = '2025-03-10'
const profile = () => useStore.getState().S
const render = () => {
  const host = mountTopSheet(mounted)
  hosts.push(host)
  return host
}
const click = (host: ParentNode, text: string) => interact(() => requiredTestValue(buttonIn(host, text)).click())

beforeAll(() => loadSolidSheets())
beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [], toastMsg: '' })
})
afterEach(() => {
  unmountAll(mounted)
  hosts.splice(0).forEach((host) => host.remove())
})

it('logs an activity on the requested day and keeps an older entry’s extra details on edit', () => {
  activitySheet({ day })
  const form = render()
  click(form, 'Hike')
  click(form, '90 min')
  interact(() => typeInto(form.querySelector('textarea'), '  Steep trail  '))
  click(form, 'Save')
  const saved = requiredTestValue(activitiesOf(profile())[0])
  expect(saved).toMatchObject({ d: day, sport: 'hike', min: 90, note: 'Steep trail' })

  useStore.getState().update((s) => {
    s.activities = withActivity(s.activities, saved.id, { ...saved, km: 7, title: 'Trail' })
  })
  activitySheet({ id: saved.id })
  const edit = render()
  expect(edit.querySelector('h3')?.textContent).toBe('Edit activity')
  click(edit, '60 min')
  click(edit, 'Save')
  expect(activitiesOf(profile())[0]).toMatchObject({ id: saved.id, min: 60, km: 7, title: 'Trail' })
  activitySheet({ id: saved.id })
  click(render(), 'Remove')
  expect(activitiesOf(profile())).toEqual([])
})

it('switches presets by recovery kind and keeps a custom duration when the kind changes', () => {
  recoverySheet({ day })
  const form = render()
  const minutes = requiredTestValue(form.querySelector<HTMLInputElement>('input[aria-label="Minutes"]'))
  expect(minutes.value).toBe('15')
  click(form, 'Ice bath')
  expect(minutes.value).toBe('3')
  interact(() => typeInto(minutes, '13'))
  click(form, 'Massage')
  expect(minutes.value).toBe('13')
  click(form, 'Save')

  const saved = requiredTestValue(recoverySessionsOf(profile())[0])
  expect(saved).toMatchObject({ kind: 'massage', min: 13, d: day })
  recoverySheet({ id: saved.id })
  const edit = render()
  expect(edit.querySelector('h3')?.textContent).toBe('Edit recovery')
  click(edit, 'Remove')
  expect(recoverySessionsOf(profile())).toEqual([])
})
