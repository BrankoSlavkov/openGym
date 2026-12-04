/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Modules (lib/modules.ts), in Solid: the page, the preset row, the switches, and the one
// question before a connected module goes off.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { ConfirmOptions } from '../components/sheets/ConfirmSheet.solid.tsx'
import { MODULES, isOn, presetOf } from '../lib/modules.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => ({ confirms: [] as ConfirmOptions[] }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', () => ({
  confirmSheet: (opts: ConfirmOptions) => mocks.confirms.push(opts),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/', remoteAuth: () => null }))

const { default: ModulesPage } = await import('./Modules.solid.tsx')
const { connectionNotes } = await import('./modules/connection-notes.ts')
const { DEF, useStore } = await import('../store/useStore.ts')
const { useUI } = await import('../store/useUI.ts')
const { mountTopSheet, unmountAll } = await import('../components/sheets/top-sheet.test-util.ts')

let host: HTMLDivElement, root: TestRoot
const sheets: TestRoot[] = []
const S = () => useStore.getState().S
beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  useUI.setState({ sheets: [] })
  mocks.confirms = []
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  unmountAll(sheets)
  interact(() => root.unmount())
  document.body.innerHTML = ''
})

const mount = () => interact(() => root.render(() => <ModulesPage />))
const row = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === title)
const sw = (title: string) =>
  requiredTestValue(requiredTestValue(row(title)).querySelector<HTMLElement>('[role="switch"]'))
const value = (title: string) => requiredTestValue(requiredTestValue(row(title)).querySelector('.lrow-v')).textContent

describe('the Modules page', () => {
  it('lists every module in its group, all on for a profile from before Modules', () => {
    // Community shows only on a server with a library (LIBRARY=on), to a signed-in profile.
    useStore.setState({ user: { id: 'u1', name: 'Anna' }, config: { shared: { types: ['sound'] } } } as never)
    mount()
    expect([...host.querySelectorAll('.sect-t')].map((h) => h.textContent)).toEqual(
      expect.arrayContaining(['Training', 'Body and health', 'Extras']),
    )
    for (const m of MODULES) {
      expect(row(m.title), m.id).toBeTruthy()
      expect(requiredTestValue(requiredTestValue(row(m.title)).querySelector('.lrow-s')).textContent).toBe(m.desc)
      expect(sw(m.title).getAttribute('aria-checked')).toBe('true')
      expect(requiredTestValue(row(m.title)).dataset.tour).toBe('module-' + m.id)
    }
    expect(value('Start from')).toBe('Everything')
  })

  it('Community is not offered where the server has no library', () => {
    mount()
    expect(row('Community')).toBeFalsy()
  })

  it('a switch writes that one module, and the preset turns Custom', () => {
    mount()
    interact(() => sw('Motivation').click())
    expect(S().modules).toEqual({ motivation: false })
    expect(sw('Motivation').getAttribute('aria-checked')).toBe('false')
    expect(value('Start from')).toBe('Custom')
    expect(host.textContent).toContain('7 of 8 modules on.')
    interact(() => sw('Motivation').click())
    expect(isOn(S(), 'motivation')).toBe(true)
  })

  it('the preset row picks a preset for every module at once', () => {
    mount()
    interact(() => requiredTestValue(row('Start from')).click())
    const sheet = mountTopSheet(sheets)
    const opt = [...sheet.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent.includes('Just training'),
    )
    interact(() => requiredTestValue(opt).click())
    expect(presetOf(S())).toBe('training')
    expect(isOn(S(), 'body')).toBe(false)
    expect(isOn(S(), 'effort')).toBe(true)
  })

  it('asks once before switching off a module that is connected, and pauses on yes', () => {
    useStore.getState().update((s) => {
      s.coach = { consent: { agreedAt: '2026-10-01T00:00:00Z' }, cadence: { everyWorkouts: 3 } } as never
    })
    mount()
    interact(() => sw('AI Coach').click())
    expect(S().modules).toBeUndefined()
    expect(mocks.confirms).toHaveLength(1)
    expect(mocks.confirms[0].title).toBe('Switch off AI Coach?')
    interact(() => requiredTestValue(mocks.confirms[0].onConfirm)())
    expect(isOn(S(), 'coach')).toBe(false)
    // back on needs no question
    interact(() => sw('AI Coach').click())
    expect(isOn(S(), 'coach')).toBe(true)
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
