// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// @vitest-environment happy-dom
// Settings → Modules (lib/modules.js): the page, the preset row, the switches, the one question
// before a connected module goes off, and the Settings root and search following the modules.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MODULES, isOn, presetOf } from '../lib/modules.ts'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => {
  const state = { S: null, user: null, config: null, confirms: [], sheets: [] }
  state.snapshot = () => ({
    S: state.S,
    user: state.user,
    config: state.config,
    update: (mut) => {
      const next = structuredClone(state.S)
      mut(next)
      state.S = next
    },
  })
  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})
vi.mock('../sheets.tsx', () => ({ confirmSheet: (opts) => mocks.confirms.push(opts) }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({ connections: [] })) }))

import ModulesPage, { connectionNotes } from './Modules.tsx'
import { bindUI } from '../components/ui.tsx'

let host, root
beforeEach(() => {
  mocks.S = { unit: 'kg', workouts: [] }
  mocks.user = null
  mocks.config = null
  mocks.confirms = []
  mocks.sheets = []
  bindUI({
    getState: () => ({
      openSheet: (render) => {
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
const row = (title) =>
  [...host.querySelectorAll('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)
const sw = (title) => row(title).querySelector('[role="switch"]')

describe('the Modules page', () => {
  it('lists every module in its group, all on for a profile from before Modules', () => {
    // Community shows only on a server with a library (LIBRARY=on), to a signed-in profile.
    mocks.user = { id: 'u1', name: 'Anna' }
    mocks.config = { shared: { types: ['sound'] } }
    void mount()
    expect([...host.querySelectorAll('.sect-t')].map((h) => h.textContent)).toEqual(
      expect.arrayContaining(['Training', 'Body and health', 'Extras']),
    )
    for (const m of MODULES) {
      expect(row(m.title), m.id).toBeTruthy()
      expect(row(m.title).querySelector('.lrow-s').textContent).toBe(m.desc)
      expect(sw(m.title).getAttribute('aria-checked')).toBe('true')
    }
    expect(row('Start from').querySelector('.lrow-v').textContent).toBe('Everything')
  })

  it('Community is not offered where the server has no library', () => {
    void mount()
    expect(row('Community')).toBeFalsy()
  })

  it('a switch writes that one module, and the preset turns Custom', () => {
    void mount()
    void act(() => sw('Motivation').click())
    expect(mocks.S.modules).toEqual({ motivation: false })
    void mount()
    expect(sw('Motivation').getAttribute('aria-checked')).toBe('false')
    expect(row('Start from').querySelector('.lrow-v').textContent).toBe('Custom')
    expect(host.textContent).toContain('8 of 9 modules on.')
    void act(() => sw('Motivation').click())
    expect(isOn(mocks.S, 'motivation')).toBe(true)
  })

  it('the preset row picks a preset for every module at once', () => {
    void mount()
    void act(() => row('Start from').click())
    const sheet = mocks.sheets.at(-1)
    const box = document.createElement('div')
    document.body.appendChild(box)
    const r2 = createRoot(box)
    act(() => r2.render(sheet(() => {})))
    const opt = [...box.querySelectorAll('button')].find((b) => b.textContent.includes('Just training'))
    act(() => opt.click())
    act(() => r2.unmount())
    box.remove()
    expect(presetOf(mocks.S)).toBe('training')
    expect(isOn(mocks.S, 'body')).toBe(false)
    expect(isOn(mocks.S, 'effort')).toBe(true)
  })

  it('asks once before switching off a module that is connected, and pauses on yes', () => {
    mocks.S.coach = { consent: { agreedAt: 1 }, cadence: { everyWorkouts: 3 } }
    void mount()
    void act(() => sw('AI Coach').click())
    expect(mocks.S.modules).toBeUndefined()
    expect(mocks.confirms).toHaveLength(1)
    expect(mocks.confirms[0].title).toBe('Switch off AI Coach?')
    void act(() => mocks.confirms[0].onConfirm())
    expect(isOn(mocks.S, 'coach')).toBe(false)
    // back on needs no question
    void mount()
    void act(() => sw('AI Coach').click())
    expect(isOn(mocks.S, 'coach')).toBe(true)
    expect(mocks.confirms).toHaveLength(1)
  })

  it('names what pauses for each connected module, and nothing for the rest', () => {
    const notes = connectionNotes(['health', 'integrations', 'coach', 'body'], {
      webhooks: 2,
      coach: true,
    })
    expect(notes).toHaveLength(2)
    expect(notes[0]).toBe('Your webhooks stop sending while Integrations is off. They stay set up.')
    expect(connectionNotes(['health', 'integrations'], {})).toEqual([])
    for (const n of notes) expect(n).not.toMatch(/—/)
  })
})
