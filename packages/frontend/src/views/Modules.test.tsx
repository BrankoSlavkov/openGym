import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Settings → Modules (lib/modules.js): the page, the preset row, the switches, the one question
// before a connected module goes off, and the Settings root and search following the modules.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { MODULES, isOn, presetOf } from '../lib/modules.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, user: null as null | { id: string; name: string; }, config: null as null | { shared: { types: string[]; }; }, confirms: [] as NonNullable<Parameters<typeof import('../sheets.tsx').confirmSheet>[0]>[], sheets: [] as Array<(close: () => void) => React.ReactNode> ,
snapshot: () => ({
    S: state.S,
    user: state.user,
    config: state.config,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})
vi.mock('../sheets.tsx', () => ({ confirmSheet: (opts: NonNullable<Parameters<typeof import('../sheets.tsx').confirmSheet>[0]>) => mocks.confirms.push(opts) }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({ connections: [] })) }))

import ModulesPage, { connectionNotes } from './Modules.tsx'
import { bindUI } from '../components/ui.tsx'

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  mocks.S = { unit: 'kg', workouts: [] }
  mocks.user = null
  mocks.config = null
  mocks.confirms = []
  mocks.sheets = []
  bindUI({
    getState: () => ({
      openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => {
        mocks.sheets.push(render)
        return { close: vi.fn() }
      },
    }),
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<ModulesPage />))
const row = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const sw = (title: string) => requiredTestValue(row(title)).querySelector<HTMLElement>('[role="switch"]')

describe('the Modules page', () => {
  it('lists every module in its group, all on for a profile from before Modules', () => {
    // Community shows only on a server with a library (LIBRARY=on), to a signed-in profile.
    mocks.user = { id: 'u1', name: 'Anna' }
    mocks.config = { shared: { types: ['sound'] } }
    void mount()
    expect([...host.querySelectorAll<HTMLElement>('.sect-t')].map((h) => h.textContent)).toEqual(
      expect.arrayContaining(['Training', 'Body and health', 'Extras']),
    )
    for (const m of MODULES) {
      expect(row(m.title), m.id).toBeTruthy()
      expect(requiredTestValue(requiredTestValue(row(m.title)).querySelector<HTMLElement>('.lrow-s')).textContent).toBe(m.desc)
      expect(requiredTestValue(sw(m.title)).getAttribute('aria-checked')).toBe('true')
    }
    expect(requiredTestValue(requiredTestValue(row('Start from')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Everything')
  })

  it('Community is not offered where the server has no library', () => {
    void mount()
    expect(row('Community')).toBeFalsy()
  })

  it('a switch writes that one module, and the preset turns Custom', () => {
    void mount()
    void act(() => requiredTestValue(sw('Motivation')).click())
    expect(requiredTestValue(mocks.S).modules).toEqual({ motivation: false })
    void mount()
    expect(requiredTestValue(sw('Motivation')).getAttribute('aria-checked')).toBe('false')
    expect(requiredTestValue(requiredTestValue(row('Start from')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Custom')
    expect(host.textContent).toContain('7 of 8 modules on.')
    void act(() => requiredTestValue(sw('Motivation')).click())
    expect(isOn(mocks.S, 'motivation')).toBe(true)
  })

  it('the preset row picks a preset for every module at once', () => {
    void mount()
    void act(() => requiredTestValue(row('Start from')).click())
    const sheet = mocks.sheets.at(-1)
    const box = document.createElement('div')
    document.body.appendChild(box)
    const r2 = createRoot(box)
    act(() => r2.render(requiredTestValue(sheet)(() => {})))
    const opt = [...box.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.includes('Just training'))
    act(() => requiredTestValue(opt).click())
    act(() => r2.unmount())
    box.remove()
    expect(presetOf(mocks.S)).toBe('training')
    expect(isOn(mocks.S, 'body')).toBe(false)
    expect(isOn(mocks.S, 'effort')).toBe(true)
  })

  it('asks once before switching off a module that is connected, and pauses on yes', () => {
    requiredTestValue(mocks.S).coach = { consent: { agreedAt: '2026-10-01T00:00:00Z' }, cadence: { everyWorkouts: 3 } }
    void mount()
    void act(() => requiredTestValue(sw('AI Coach')).click())
    expect(requiredTestValue(mocks.S).modules).toBeUndefined()
    expect(mocks.confirms).toHaveLength(1)
    expect(mocks.confirms[0].title).toBe('Switch off AI Coach?')
    void act(() => requiredTestValue(mocks.confirms[0].onConfirm)())
    expect(isOn(mocks.S, 'coach')).toBe(false)
    // back on needs no question
    void mount()
    void act(() => requiredTestValue(sw('AI Coach')).click())
    expect(isOn(mocks.S, 'coach')).toBe(true)
    expect(mocks.confirms).toHaveLength(1)
  })

  it('names what pauses for each connected module, and nothing for the rest', () => {
    const notes = connectionNotes(['health', 'coach', 'body'], { coach: true })
    expect(notes).toHaveLength(1)
    expect(notes[0]).toBe('Scheduled Coach reviews take a break while the AI Coach is off. Your setup and chats stay.')
    expect(connectionNotes(['health', 'coach'], {})).toEqual([])
    for (const n of notes) expect(n).not.toMatch(/—/)
  })
})
