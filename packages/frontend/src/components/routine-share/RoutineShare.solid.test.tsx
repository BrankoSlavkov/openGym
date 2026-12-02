/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../../test-required.ts'
// @vitest-environment happy-dom
// "Share with a friend": the sheet builds the link and hands it to the share sheet (weights and
// name only when switched on), a routine too big for a link goes as a plan file, and a link that
// comes in opens a preview whose Add puts a new routine next to the ones already there.
import type { Element as SolidElement } from 'solid-js'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const m = vi.hoisted(() => {
  const state = {
    S: null as import('../../lib/domain-types.ts').AppState | null,
    sheets: [] as ((close: () => void) => SolidElement)[],
    toasts: [] as string[],
    navs: [] as Parameters<typeof import('../../lib/nav.ts').nav>[0][],
    user: null as null | { name: string },
    store: () => ({
      S: state.S,
      user: state.user,
      update: (mut: (arg0: import('../../lib/domain-types.ts').AppState) => void) => {
        const next = structuredClone(state.S)
        mut(requiredTestValue(next))
        state.S = next
      },
    }),
  }

  return state
})

vi.mock('../../store/useStore.ts', () => {
  const useStore = (sel?: (state: ReturnType<typeof m.store>) => unknown) => (sel ? sel(m.store()) : m.store())
  useStore.getState = m.store
  useStore.select = (sel: (state: ReturnType<typeof m.store>) => unknown) => () => sel(m.store())
  return { useStore }
})
vi.mock('../../store/useUI.ts', () => {
  const ui = {
    openSheet: (_render: unknown, opts?: { view?: (close: () => void) => SolidElement }) => {
      if (opts?.view) m.sheets.push(opts.view)
      return { close: vi.fn() }
    },
    toast: (msg: string) => m.toasts.push(msg),
  }
  const useUI = (sel?: (state: typeof ui) => unknown) => (sel ? sel(ui) : ui)
  useUI.getState = () => ui
  return { useUI }
})
vi.mock('../../lib/nav.ts', () => ({
  nav: (to: Parameters<typeof import('../../lib/nav.ts').nav>[0]) => m.navs.push(to),
}))

import { shareRoutineSheet } from './ShareRoutineSheet.solid.tsx'
import { openRoutinePayload, incomingLink, _resetRoutineLinksForTests } from './routine-links.ts'
import { loadSolidSheets } from '../sheets/solid-sheets-lazy.ts'
import { routinePayloadFromUrl, decodePayload, encodePayload, routineLinkBundle } from '../../lib/routine-link.ts'
import { parsePlan } from '../../lib/plan-share.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { $ } from '../../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'

const BENCH = '0025'
let host: HTMLElementTagNameMap['div'], root: TestRoot
const flush = () =>
  interactAsync(async () => {
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0))
  })
const openSheet = async () => {
  const view = requiredTestValue(m.sheets.at(-1))
  await interactAsync(async () => {
    root.render(() => view(vi.fn()))
  })
  await flush()
}
const click = async (el: { click: () => void }) => {
  await interactAsync(async () => {
    el.click()
  })
  await flush()
}
const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(text))
const push = { id: 'r1', name: 'Push Day', ex: [{ id: BENCH, sets: 3, reps: 8, weight: 80 }] }

// The preview opens from the lazy sheet chunk: loaded ahead, so it is on the stack right away.
beforeAll(() => loadSolidSheets())
beforeEach(() => {
  m.S = { unit: 'kg', routines: [push], week: {}, customEx: [], workouts: [] }
  m.sheets = []
  m.toasts = []
  m.navs = []
  m.user = { name: 'Alex' }
  _resetRoutineLinksForTests()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  Reflect.deleteProperty(navigator, 'share')
})

describe('Share with a friend', () => {
  it('shares an opengym.ch/r link with a short text, without weights or name by default', async () => {
    const share = vi.fn<(data?: ShareData) => Promise<void>>(() => Promise.resolve())
    navigator.share = share
    shareRoutineSheet(push)
    await openSheet()
    await click(requiredTestValue(button('Share link')))
    // The link is compressed (CompressionStream), which can outlast a few ticks on a busy CI
    // runner: wait for the share sheet. A late one would land in the next test's share mock.
    await vi.waitFor(() => expect(share).toHaveBeenCalledTimes(1), { timeout: 5000 })
    const { url, text } = requiredTestValue(share.mock.calls[0][0])
    expect(text).toBe('Here’s my Push Day on RepLedger 💪')
    expect(requiredTestValue(url).startsWith('https://opengym.ch/r#1.')).toBe(true)
    const data = await decodePayload(routinePayloadFromUrl(url))
    expect(parsePlan(data).routines[0].ex[0].weight).toBeUndefined()
    expect(data.from).toBeUndefined()
  })

  it('takes the weights and the name along when switched on', async () => {
    const share = vi.fn<(data?: ShareData) => Promise<void>>(() => Promise.resolve())
    navigator.share = share
    shareRoutineSheet(push)
    await openSheet()
    const [weights, name] = host.querySelectorAll<HTMLElement>('[role="switch"]')
    await click(weights)
    await click(name)
    expect($<HTMLInputElement>(host, 'input').value).toBe('Alex')
    await click(requiredTestValue(button('Share link')))
    await vi.waitFor(() => expect(share).toHaveBeenCalledTimes(1), { timeout: 5000 })
    const data = await decodePayload(routinePayloadFromUrl(requiredTestValue(share.mock.calls[0][0]).url))
    expect(parsePlan(data).routines[0].ex[0].weight).toBe(80)
    expect(data.from).toBe('Alex')
  })

  it('a routine too big for a link goes as a plan file', async () => {
    const big = {
      id: 'b',
      name: 'Everything',
      ex: Object.keys(EXIDX)
        .slice(0, 120)
        .map((id) => ({ id, sets: 3, reps: 8, note: 'a note to make it long ' + id })),
    }
    const share = vi.fn()
    navigator.share = share
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    shareRoutineSheet(big)
    await openSheet()
    await click(requiredTestValue(button('Share link')))
    // Compressing 120 exercises can outlast a few ticks on a slow CI runner: wait for the result.
    await vi.waitFor(() => expect(clicks).toHaveBeenCalled(), { timeout: 5000 })
    expect(share).not.toHaveBeenCalled()
    expect(m.toasts.at(-1)).toMatch(/plan file/)
    clicks.mockRestore()
  })
})

describe('an incoming routine link', () => {
  it('opens a preview, and Add puts a new routine next to yours', async () => {
    const payload = await encodePayload(routineLinkBundle(requiredTestValue(m.S), push, { weights: true, from: 'Sam' }))
    expect(await openRoutinePayload(payload)).toBe(true)
    await openSheet()
    expect(host.textContent).toContain('Push Day')
    expect(host.textContent).toContain('From Sam')
    await click(requiredTestValue(button('Add to my routines')))
    expect(requiredTestValue(m.S).routines).toHaveLength(2)
    expect(requiredTestValue(requiredTestValue(m.S).routines)[0]).toEqual(push)
    expect(requiredTestValue(requiredTestValue(m.S).routines)[1].name).toBe('Push Day (from Sam)')
    expect(m.navs.at(-1)).toBe('/plan/r/' + requiredTestValue(requiredTestValue(m.S).routines)[1].id)
  })

  it('shows a friend’s own exercise as they typed it, and catalogue names in their casing', async () => {
    requiredTestValue(m.S).customEx = [{ id: 'c-turm', n: 'am Turm', bp: 'back', eq: 'cable', custom: true }]
    const pull = {
      id: 'r2',
      name: 'Pull',
      ex: [
        { id: 'c-turm', sets: 3, reps: 10, weight: 40 },
        { id: BENCH, sets: 3, reps: 8, weight: 80 },
      ],
    }
    const payload = await encodePayload(routineLinkBundle(requiredTestValue(m.S), pull, { weights: true }))
    requiredTestValue(m.S).customEx = []
    expect(await openRoutinePayload(payload)).toBe(true)
    await openSheet()
    const names = [...host.querySelectorAll<HTMLElement>('.item .tt')]
    expect(names.map((n) => n.textContent)).toEqual(['am Turm', 'Barbell Bench Press'])
    // no CSS on top that would title-case it again
    expect(names.every((n) => !n.classList.contains('capitalize'))).toBe(true)
  })
  it('says why a broken or newer link does not open', async () => {
    expect(await openRoutinePayload('1.j.bm9wZQ')).toBe(false)
    expect(m.toasts.at(-1)).toBe('This routine link is broken or cut off.')
    expect(await openRoutinePayload('9.d.abc')).toBe(false)
    expect(m.toasts.at(-1)).toMatch(/newer version of RepLedger/)
    expect(m.sheets).toHaveLength(0)
  })
})

describe('links that open the app', () => {
  it('tells a friend’s routine from a whole library routine', () => {
    expect(incomingLink('https://opengym.ch/r#1.j.e30')).toEqual({ payload: '1.j.e30' })
    expect(incomingLink('https://opengym.ch/routines/bar-and-floor/')).toMatchObject({
      link: { kind: 'routine', slug: 'bar-and-floor' },
    })
    expect(incomingLink('https://opengym.ch/routines/submit/')).toMatchObject({
      link: { kind: 'page', browserUrl: 'https://opengym.ch/routines/submit/index.html' },
    })
    expect(incomingLink('https://lib.example/routines/a/')).toBe(null)
    expect(incomingLink('https://lib.example/routines/a/', 'https://lib.example/routines/index.json')).toMatchObject({
      link: { slug: 'a' },
    })
    expect(incomingLink('https://opengym.ch/nfc?do=start')).toBe(null)
  })
})
