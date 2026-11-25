import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// Importing a one-routine plan file toasted "Added 1 routines to your plan" (QA copy): the
// sheet's summary line already picked the singular, the toast after the merge did not.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { planImportSheet } from './sheets.tsx'
import { parsePlan } from './lib/plan-share.ts'
import { EXDB } from './lib/exercises.ts'

const clone = (v: ProfileState) => JSON.parse(JSON.stringify(v))
const ids = EXDB.filter((e) => e.bp !== 'cardio')
  .slice(0, 2)
  .map((e) => e.id)
const mounted: Root[] = []

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return host
}
const buttonFor = (host: HTMLDivElement, label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === label)
const bundleOf = (routines: { id: string; name: string; emoji: null; ex: { id: string; sets: number; reps: number; weight: number }[] }[]) => parsePlan({ opengym_plan: 1, unit: 'kg', week: {}, routines, customEx: [] }, 'kg')
const routine = (id: string, name: string) => ({ id, name, emoji: null, ex: [{ id: ids[0], sets: 3, reps: 8, weight: 40 }] })

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
  const S = clone(useStore.getState().S)
  S.routines = []
  S.week = {}
  useStore.setState({ S, user: null })
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('Plan import sheet — the toast counts what it added', () => {
  it('says "1 routine" for a single routine', () => {
    planImportSheet(bundleOf([routine('a', 'Push')]))
    const host = renderTop()
    act(() => {
      requiredTestValue(buttonFor(host, 'Add to my plan')).click()
    })
    expect(useStore.getState().S.routines).toHaveLength(1)
    expect(useUI.getState().toastMsg).toBe('Added 1 routine to your plan')
  })

  it('keeps the plural for several', () => {
    planImportSheet(bundleOf([routine('a', 'Push'), routine('b', 'Pull')]))
    const host = renderTop()
    act(() => {
      requiredTestValue(buttonFor(host, 'Add to my plan')).click()
    })
    expect(useUI.getState().toastMsg).toBe('Added 2 routines to your plan')
  })
})
