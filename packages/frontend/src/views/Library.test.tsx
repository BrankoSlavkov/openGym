import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Favourites (issue #6): the Library floats starred exercises to the top of the current
// result list — after the search and body-part filters, without reordering the rest.
import appCss from 'virtual:opengym-selector-css'
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Library from './Library.tsx'
import { EXDB } from '../lib/exercises.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null ,
snapshot: () => ({
    S: state.S,
    user: null,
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
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({ exerciseDetailSheet: vi.fn(), addToRoutineSheet: vi.fn(), customExSheet: vi.fn() }))

const mounted: Root[] = []
function render() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(<Library />))
  return host
}
const names = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLElement>('.item .tt')].map((el) => el.textContent).slice(1) // drop "Create your own"
const cssSource = appCss

beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    lang: 'en',
    routines: [],
    workouts: [],
    customEx: [],
    exWeights: {},
    equipProfiles: [],
    activeEquipId: null,
    equipFilterOn: false,
  }
  document.body.innerHTML = ''
})
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('Library favourites', () => {
  it('puts favourites first, marked with a star, and leaves the rest in catalogue order', () => {
    const plain = names(render())
    act(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
    const fav = [plain[6], plain[2]]
    requiredTestValue(mocks.S).favEx = fav.map((n) => requiredTestValue(EXDB.find((e) => e.n === n)).id)
    const host = render()
    const shown = names(host)
    expect(shown.slice(0, 2)).toEqual(plain.filter((n) => fav.includes(n)))
    expect(shown.slice(2)).toEqual(plain.filter((n) => !fav.includes(n)))
    const rows = [...host.querySelectorAll<HTMLElement>('.item')].slice(1)
    expect(rows[0].querySelector<HTMLElement>('.fav-star')).not.toBeNull()
    expect(rows[2].querySelector<HTMLElement>('.fav-star')).toBeNull()
  })

  // The Library is the one page whose header puts a text button beside the title, so it leaves the
  // title the least room of anywhere in the app — 95px for Polish, 125px for Russian on a 320px
  // screen. The button must stay reachable (it is flex:none, the title block shrinks), but a title
  // squeezed that far must not come apart: at 34px "Упражнения" broke into three lines, so the
  // title drops a step on phone widths and breaks a word only as a last resort.
  it('keeps the header button reachable without shredding the title', () => {
    expect(cssSource).toContain('.hdr>div{min-width:0}')
    expect(cssSource).toContain('.hdr>.btn{flex:none}')
    // the page title is --fs-large, which drops from 34 to 30 px on phone widths (P1 type scale)
    expect(cssSource).toMatch(/\.hdr h1\{font-size:var\(--fs-large\)/)
    expect(cssSource).toMatch(/@media \(max-width:420px\)\{:root\{--fs-large:1\.875rem\}\}/)
    const h1 = cssSource.match(/^\.hdr h1\{([^}]*)\}/m)
    expect(h1?.[1]).toContain('overflow-wrap:break-word')
    expect(requiredTestValue(h1)[1]).not.toContain('overflow-wrap:anywhere')
    expect(requiredTestValue(h1)[1]).not.toContain('hyphens:auto')
  })

  it('keeps a favourite on top inside a body-part filter, but never pulls one in from elsewhere', () => {
    const chest = EXDB.filter((e) => e.bp === 'chest')
    const legs = EXDB.find((e) => e.bp !== 'chest')
    requiredTestValue(mocks.S).favEx = [chest[4].id, requiredTestValue(legs).id]
    const host = render()
    const chip = [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((b) => b.textContent === 'chest')
    void act(() => requiredTestValue(chip).click())
    const shown = names(host)
    expect(shown[0]).toBe(chest[4].n)
    expect(shown).not.toContain(requiredTestValue(legs).n)
  })
})

// The header counts the catalogue, and from the first exercise of your own, those too (owner
// request for v1.3.10): "1324 animated exercises + 5 of your own". It has to stay one line on a
// phone, so it runs under the title row at full width, never wraps, and ellipsizes as a last resort.
describe('Library header count', () => {
  const sub = (host: HTMLDivElement) => requiredTestValue(host.querySelector<HTMLElement>('.hdr .sub')).textContent
  const own = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: 'c' + i, n: 'my move ' + i, bp: 'chest', eq: '', custom: true as const }))
  it('shows only the catalogue while you have no exercises of your own', () => {
    expect(sub(render())).toBe(`${EXDB.length} exercises with animations`)
  })

  it('adds "+ 1 of your own" for a single custom exercise', () => {
    requiredTestValue(mocks.S).customEx = own(1)
    expect(sub(render())).toBe(`${EXDB.length} animated exercises + 1 of your own`)
  })

  it('adds the count for several custom exercises', () => {
    requiredTestValue(mocks.S).customEx = own(5)
    expect(sub(render())).toBe(`${EXDB.length} animated exercises + 5 of your own`)
  })

  it('keeps the subtitle on one line on wider screens, clipping with an ellipsis', () => {
    expect(sub(render())).toBeTruthy()
    const rule = cssSource.match(/^\.hdr\.lib-hdr>\.sub\.lib-count\{([^}]*)\}/m)?.[1] || ''
    expect(rule).toContain('white-space:nowrap')
    expect(rule).toContain('overflow:hidden')
    expect(rule).toContain('text-overflow:ellipsis')
    expect(rule).toContain('flex:1 0 100%')
    expect(cssSource).toMatch(/^\.hdr\.lib-hdr\{[^}]*flex-wrap:wrap/m)
  })

  it('lets the subtitle wrap on narrow phones so nothing is cut at 320 px', () => {
    const narrow =
      cssSource.match(/@media \(max-width:360px\)\{\.hdr\.lib-hdr>\.sub\.lib-count\{([^}]*)\}\}/)?.[1] || ''
    expect(narrow).toContain('white-space:normal')
    expect(narrow).toContain('overflow:visible')
  })
})

describe('Library similar exercises', () => {
  const search = (host: HTMLDivElement, text: string) => {
    const input = host.querySelector<HTMLInputElement>('.search input')
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const setter = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    act(() => {
      requiredTestValue(setter).call(input, text)
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  const label = (host: HTMLDivElement) => host.querySelector<HTMLElement>('.similar-label')?.textContent || null

  it('offers what comes close instead of "No match" when nothing matches exactly', () => {
    const host = render()
    search(host, 'dumbbell curl qwxz')
    expect(label(host)).toBe('No exact match. These come close:')
    expect(host.textContent).not.toContain('No match')
    expect(
      names(host)
        .slice(0, 5)
        .some((n) => /dumbbell.*curl/.test(n)),
    ).toBe(true)
  })

  it('lists similar ones under a short result list, without repeating a result', () => {
    const host = render()
    search(host, 'face pull')
    expect(label(host)).toBe('Similar exercises')
    const all = names(host)
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('Library gym filter while searching', () => {
  const search = (host: HTMLDivElement, text: string) => {
    const input = host.querySelector<HTMLInputElement>('.search input')
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const setter = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    act(() => {
      requiredTestValue(setter).call(input, text)
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  const line = (host: HTMLDivElement) => [...host.querySelectorAll<HTMLElement>('span')].find((el) => el.textContent.startsWith('Not in "Home"'))
  const homeOnlyDumbbells = () => {
    requiredTestValue(mocks.S).equipProfiles = [{ id: 'home', name: 'Home', equipment: ['dumbbell'], accV: 1 }]
    requiredTestValue(mocks.S).activeEquipId = 'home'
    requiredTestValue(mocks.S).equipFilterOn = true
  }

  it('says how many matches the gym hid, and shows them all on a tap', () => {
    homeOnlyDumbbells()
    const host = render()
    search(host, 'bench press')
    const kept = names(host).length
    expect(requiredTestValue(line(host)).textContent).toMatch(/^Not in "Home": \d+ more$/)
    expect(Number(requiredTestValue(requiredTestValue(line(host)).textContent.match(/(\d+) more/))[1])).toBeGreaterThan(0)
    void act(() => requiredTestValue(requiredTestValue(line(host)).nextElementSibling).dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(line(host)).toBeUndefined()
    expect(names(host).length).toBeGreaterThan(kept)
  })
  it('says nothing while browsing, or when the gym hid none of the matches', () => {
    homeOnlyDumbbells()
    const host = render()
    expect(line(host)).toBeUndefined()
    search(host, 'dumbbell curl')
    expect(names(host).length).toBeGreaterThan(0)
    expect(line(host)).toBeUndefined()
  })
})
