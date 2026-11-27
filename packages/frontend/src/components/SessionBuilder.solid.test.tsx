/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Tap muscles, get a session (Solid): the duration switch, a swap, Start and Save as routine.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const m = vi.hoisted(() => ({ navs: [] as unknown[], start: vi.fn() }))
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (to: unknown) => m.navs.push(to) }))
vi.mock('./start/start-flow.ts', async (orig) => ({ ...(await orig<object>()), startBuiltSession: m.start }))

import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { loadSolidSheets, sessionBuilderSheet } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from './sheets/top-sheet.test-util.ts'
import { interact, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
let host: HTMLDivElement
const names = () => [...host.querySelectorAll('.sb-item .tt')].map((n) => n.textContent)

beforeAll(() => loadSolidSheets())
beforeEach(() => {
  m.navs = []
  m.start.mockClear()
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: { ...structuredClone(DEF), routines: [] }, user: null })
  sessionBuilderSheet(['chest'])
  host = mountTopSheet(mounted)
})
afterEach(() => {
  unmountAll(mounted)
  document.body.innerHTML = ''
})

describe('the session builder', () => {
  it('builds a session for the muscle and changes it with the duration and a swap', () => {
    expect(host.querySelector('h3')?.textContent).toBe('Session for Chest')
    const first = names()
    expect(first.length).toBeGreaterThan(0)
    expect(host.querySelector('.sb-total')?.textContent).toMatch(/^About \d+ min, \d+ exercises?\.$/)
    interact(() => requiredTestValue(buttonIn(host, '20 min')).click())
    const short = names()
    expect(short.length).toBeLessThanOrEqual(first.length)
    const swap = requiredTestValue(host.querySelector<HTMLButtonElement>('.sb-item button[aria-label^="Swap "]'))
    interact(() => swap.click())
    expect(names()).toHaveLength(short.length)
  })

  it('starts the session as it stands', () => {
    interact(() => requiredTestValue(buttonIn(host, 'Start workout')).click())
    expect(m.start).toHaveBeenCalledOnce()
    const [cfgs, title] = m.start.mock.calls[0]
    expect(cfgs).toHaveLength(names().length)
    expect(title).toBe('Chest')
  })

  it('saves it as a routine and opens that', () => {
    const count = names().length
    interact(() => requiredTestValue(buttonIn(host, 'Save as routine')).click())
    const [r] = useStore.getState().S.routines
    expect(r).toMatchObject({ name: 'Chest' })
    expect(r.ex).toHaveLength(count)
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('Saved as “Chest”.')
    expect(m.navs).toEqual(['/plan/r/' + r.id])
  })
})
