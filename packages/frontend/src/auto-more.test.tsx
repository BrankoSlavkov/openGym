import { IntersectionObserverFixture } from './browser.test-util.ts'
import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
// The long exercise lists — the Library, the add-exercise picker and the muscle explorer — load
// their next page by themselves once the "Show more" button at their foot comes near the screen
// (lib/use-auto-more.ts). The button stays, and without IntersectionObserver it is the way on.
// happy-dom has no IntersectionObserver, so a fake one stands in and is fired by hand.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { exercisePicker } from './sheets.tsx'
import Library from './views/Library.solid.tsx'
import MuscleExplorerSolid from './components/MuscleExplorer.solid.tsx'
import { createComponent } from 'solid-js'
import MuscleExplorer from './components/MuscleExplorer.tsx'
import { BODYPARTS, EXDB } from './lib/exercises.ts'
import { $ } from './test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

vi.mock('./router/hooks.tsx', () => ({ useNavigate: () => () => {} }))

const observers: FakeIntersectionObserver[] = []
class FakeIntersectionObserver extends IntersectionObserverFixture {
  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    super(callback, options)
    observers.push(this)
  }
}
// The button scrolls into the observed band: every live observer reports what it watches.
const comeIntoView = () =>
  interact(() =>
    observers.forEach((o) => o.els.size && o.cb([...o.els].map((target) => ({ target, isIntersecting: true })))),
  )

const mounted: TestRoot[] = []
function render(node: import('./test-mount.ts').Renderable) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  return render(requiredTestValue(sheet).render(() => useUI.getState().closeSheet(requiredTestValue(sheet).id)))
}
const rows = (host: HTMLDivElement) => host.querySelectorAll<HTMLElement>('.list > .item').length - 1 // drop "Create your own"
const showMore = (host: HTMLDivElement) => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Show more')

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  observers.length = 0
  useUI.setState({ sheets: [], toastMsg: '' })
  useStore.setState({ S: structuredClone(DEF), user: null })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
  vi.unstubAllGlobals()
})

describe('lists load their next page as you scroll', () => {
  it('Library: the button coming into view loads the next 40', () => {
    const host = render(() => createComponent(Library, {}))
    expect(rows(host)).toBe(40)
    comeIntoView()
    expect(rows(host)).toBe(80)
    comeIntoView()
    expect(rows(host)).toBe(120)
  })

  it('picker: the next 50, the same way', () => {
    exercisePicker(vi.fn())
    const host = renderTop()
    expect(rows(host)).toBe(50)
    comeIntoView()
    expect(rows(host)).toBe(100)
  })

  it('muscle explorer: the results of a muscle load on too', () => {
    const host = render(<MuscleExplorer onDetail={vi.fn()} onPlan={vi.fn()} />)
    // the muscle with the most exercises, so there is a second page to load
    const chips = [...host.querySelectorAll<HTMLElement>('.chip[aria-pressed]')].filter((c) => c.querySelector<HTMLElement>('.dim'))
    const biggest = chips.reduce((a, b) =>
      +$(b, '.dim').textContent > +$(a, '.dim').textContent ? b : a,
    )
    void interact(() => biggest.click())
    const before = host.querySelectorAll<HTMLElement>('.list > .item').length
    expect(before).toBe(40)
    comeIntoView()
    expect(host.querySelectorAll<HTMLElement>('.list > .item').length).toBeGreaterThan(before)
  })

  it('muscle explorer (Solid): the results of a muscle load on too', () => {
    const host = render(() => createComponent(MuscleExplorerSolid, { onDetail: vi.fn(), onPlan: vi.fn() }))
    // the muscle with the most exercises, so there is a second page to load
    const chips = [...host.querySelectorAll<HTMLElement>('.chip[aria-pressed]')].filter((c) => c.querySelector<HTMLElement>('.dim'))
    const biggest = chips.reduce((a, b) =>
      +$(b, '.dim').textContent > +$(a, '.dim').textContent ? b : a,
    )
    void interact(() => biggest.click())
    const before = host.querySelectorAll<HTMLElement>('.list > .item').length
    expect(before).toBe(40)
    comeIntoView()
    expect(host.querySelectorAll<HTMLElement>('.list > .item').length).toBeGreaterThan(before)
  })

  it('stops watching once everything is shown', () => {
    // a body part with a few pages, not the whole catalogue
    const count = (bp: string) => EXDB.filter((e) => e.bp === bp).length
    const bp = BODYPARTS.filter((b) => count(b) > 40).sort((a, b) => count(a) - count(b))[0]
    const host = render(() => createComponent(Library, {}))
    void interact(() => requiredTestValue([...host.querySelectorAll<HTMLElement>('.chips .chip')].find((c) => c.textContent === bp)).click())
    for (let i = 0; i < 10 && showMore(host); i++) comeIntoView()
    expect(rows(host)).toBe(count(bp))
    expect(showMore(host)).toBeUndefined()
    expect(observers.every((o) => o.els.size === 0)).toBe(true)
  })

  it('without IntersectionObserver the button still loads more, and nothing breaks', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const host = render(() => createComponent(Library, {}))
    expect(rows(host)).toBe(40)
    void interact(() => requiredTestValue(showMore(host)).click())
    expect(rows(host)).toBe(80)
  })
})
