import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// A cardio exercise's settings in mph (Discord "miles per hour"): the speed stepper reads and
// steps in the profile's unit, and the routine keeps km/h.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { EXIDX } from './lib/exercises.ts'
import { DEF, useStore, type ProfileState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exConfigSheet } from './sheets.tsx'
import type { EntryTarget } from './lib/domain-types.ts'

const mounted: Root[] = []
function open(settings: Partial<ProfileState>, existing?: EntryTarget) {
  useStore.setState({ S: { ...structuredClone(DEF), ...settings }, user: null })
  const onSave = vi.fn()
  exConfigSheet(EXIDX['2138'], existing, onSave, null, null)
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  const speed = [...host.querySelectorAll<HTMLElement>('.stp-w')].find((w) =>
    w.querySelector<HTMLElement>('.stp-l')?.textContent.startsWith('Speed'),
  )
  const save = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Save')
  return { speed, save, onSave }
}

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useUI.setState({ sheets: [] })
  document.body.innerHTML = ''
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('cardio settings speed', () => {
  it('reads and steps in mph for a profile in pounds, and saves km/h', () => {
    const { speed, save, onSave } = open({ unit: 'lb' }, { sets: 1, min: 20, speed: 8 })
    expect(requiredTestValue(requiredTestValue(speed).querySelector<HTMLElement>('.stp-l')).textContent).toBe('Speed (mph)')
    expect(requiredTestValue(requiredTestValue(speed).querySelector('input')).value).toBe('4.97')
    void act(() => requiredTestValue(requiredTestValue(speed).querySelector<HTMLButtonElement>('button[aria-label*=": Increase"]')).click())
    expect(requiredTestValue(requiredTestValue(speed).querySelector('input')).value).toBe('5.47')
    act(() => requiredTestValue(save).click())
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ min: 20, speed: 8.8 }))
  })

  it('is unchanged in km/h', () => {
    const { speed, save, onSave } = open({ unit: 'kg' }, { sets: 1, min: 20, speed: 8 })
    expect(requiredTestValue(requiredTestValue(speed).querySelector<HTMLElement>('.stp-l')).textContent).toBe('Speed (km/h)')
    expect(requiredTestValue(requiredTestValue(speed).querySelector('input')).value).toBe('8')
    void act(() => requiredTestValue(requiredTestValue(speed).querySelector<HTMLButtonElement>('button[aria-label*=": Increase"]')).click())
    act(() => requiredTestValue(save).click())
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ speed: 8.5 }))
  })
})
