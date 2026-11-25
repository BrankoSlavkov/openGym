import { legacyProfileFixture, legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Q11 (Discord, D#858): routines in folders. Loose ones on top, each folder a header that folds
// its routines away, Archive folded to begin with, the choice remembered on the device.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import Plan from './Plan.tsx'

vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../sheets.tsx', () => ({
  dayAssignSheet: vi.fn(),
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  menuSheet: vi.fn(),
  planHasRoutines: () => true,
  exportPlanFile: vi.fn(),
  printWholePlan: vi.fn(),
  importPlanFile: vi.fn(),
}))

const routine = (id: string, name: string, folder?: string) => ({ id, name, emoji: legacyMissingEmoji, ex: [{ id: '0025' }], ...(folder ? { folder } : {}) })
let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  localStorage.clear()
  localStorage.setItem('gym_plan_view', 'routines')
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines: [
        routine('a', 'Push A', 'Block 2'),
        routine('b', 'Mobility'),
        routine('c', 'Old legs', 'Archive'),
        routine('d', 'Pull A', 'Block 2'),
      ],
      week: {},
      dayPlan: {},
    }),
    user: null,
  }))
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<Plan />))
const names = () => [...host.querySelectorAll<HTMLElement>('.plan-routines .plan-routine .tt')].map((e) => e.textContent)
const folder = (name: string) => [...host.querySelectorAll<HTMLElement>('.plan-folder')].find((b) => b.textContent.includes(name))
const click = (el: { dispatchEvent: (arg0: MouseEvent) => void }) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

describe('routine folders in Plan', () => {
  it('lists loose routines first, then each folder; Archive starts folded', () => {
    void mount()
    expect(names()).toEqual(['Mobility', 'Push A', 'Pull A'])
    expect(requiredTestValue(folder('Block 2')).getAttribute('aria-expanded')).toBe('true')
    expect(requiredTestValue(folder('Archive')).getAttribute('aria-expanded')).toBe('false')
  })

  it('folds and unfolds a folder, and remembers it', () => {
    void mount()
    click(requiredTestValue(folder('Block 2')))
    expect(names()).toEqual(['Mobility'])
    click(requiredTestValue(folder('Archive')))
    expect(names()).toEqual(['Mobility', 'Old legs'])
    void act(() => root.unmount())
    root = createRoot(host)
    void mount()
    expect(names()).toEqual(['Mobility', 'Old legs'])
  })
})
