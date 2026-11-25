// @vitest-environment happy-dom
// The React side of the router seam (router/hooks.tsx): the hooks the React views call, on a location
// store. The Solid side (the router and the bridge that publishes into the store) is covered by
// RouterBridge.solid.test.tsx.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import {
  AppRouterProvider,
  Navigate,
  PageProvider,
  locationStoreFor,
  useLocation,
  useParams,
  useSearchParams,
} from './hooks.tsx'
import { matchPath } from './app-routes.ts'
import { adoptEntry } from './app-history.ts'
import { createMemoryLocationStore } from './location-store.ts'
import { createTestRouter, TestRouter } from './testing.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div']
let root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('the memory location store (tests)', () => {
  it('says how each navigation came about: PUSH, REPLACE, and POP for back', () => {
    const store = createMemoryLocationStore(['/home'])
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/home' }, navType: 'POP' })
    store.navigate('/plan')
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/plan' }, navType: 'PUSH' })
    store.navigate('/stats?section=body', { replace: true, state: { from: '/plan' } })
    expect(store.getSnapshot()).toMatchObject({
      location: { pathname: '/stats', search: '?section=body', state: { from: '/plan' } },
      navType: 'REPLACE',
    })
    store.navigate(-1)
    expect(store.getSnapshot()).toMatchObject({ location: { pathname: '/home' }, navType: 'POP' })
  })
})

describe('an entry left by an earlier router (a tab open across the update)', () => {
  it("keeps react-router's number under the name the app reads", () => {
    window.history.replaceState({ usr: null, key: 'abc', idx: 4 }, '', '#/stats')
    adoptEntry()
    expect(window.history.state).toMatchObject({ idx: 4, __TSR_index: 4, key: 'abc', __TSR_key: 'abc' })
  })

  it('leaves a numbered entry alone, and numbers a fresh one 0', () => {
    window.history.replaceState({ __TSR_index: 1, key: 'k', __TSR_key: 'k' }, '', '#/stats')
    adoptEntry()
    expect(window.history.state).toEqual({ __TSR_index: 1, key: 'k', __TSR_key: 'k' })
    window.history.replaceState(null, '', '#/stats')
    adoptEntry()
    expect(window.history.state).toMatchObject({ __TSR_index: 0 })
  })
})

describe('params', () => {
  function Id() {
    return <p>{useParams<{ id: string }>().id ?? 'none'}</p>
  }

  it("come from the address, matched against the app's routes", () => {
    interact(() =>
      root.render(
        <TestRouter initialEntries={['/plan/r/r7']}>
          <Id />
        </TestRouter>,
      ),
    )
    expect(host.textContent).toBe('r7')
  })

  it("come from the page being drawn when it is not the address bar's (the edge swipe's preview)", () => {
    interact(() =>
      root.render(
        <TestRouter initialEntries={['/plan/r/r7']}>
          <PageProvider pathname="/plan/prog/p2" params={{ id: 'p2' }}>
            <Id />
          </PageProvider>
        </TestRouter>,
      ),
    )
    expect(host.textContent).toBe('p2')
  })
})

describe('search params and <Navigate>', () => {
  it('reads and writes the query of the current page', async () => {
    let set: ReturnType<typeof useSearchParams>[1] = () => {}
    function Q() {
      const [params, setParams] = useSearchParams()
      set = setParams
      return <p>{params.get('gym') ?? '-'}</p>
    }
    interact(() =>
      root.render(
        <TestRouter initialEntries={['/trainer?gym=g1']}>
          <Q />
        </TestRouter>,
      ),
    )
    expect(host.textContent).toBe('g1')
    await interactAsync(async () => set({ gym: 'g2' }))
    expect(host.textContent).toBe('g2')
  })

  it('<Navigate replace> goes once rendered, in place of the entry', async () => {
    const router = createTestRouter(['/coach/proposal'])
    function Where() {
      return <p>{useLocation().pathname}</p>
    }
    await interactAsync(async () =>
      root.render(
        <AppRouterProvider router={router}>
          <Navigate to="/coach" replace />
          <Where />
        </AppRouterProvider>,
      ),
    )
    expect(host.textContent).toBe('/coach')
    expect(locationStoreFor(router).getSnapshot().navType).toBe('REPLACE')
  })
})

describe('the route table', () => {
  it('names the screen, its gate and its params', () => {
    expect(matchPath('/plan/r/abc')).toMatchObject({ view: 'RoutineEdit', params: { id: 'abc' } })
    expect(matchPath('/settings/workout')).toMatchObject({ view: 'Settings', params: { page: 'workout' } })
    expect(matchPath('/community')).toMatchObject({ view: 'Community', gate: 'community' })
    expect(matchPath('/admin')).toMatchObject({ view: 'Admin', gate: 'admin' })
    expect(matchPath('/coach/proposal')).toMatchObject({ gate: 'coach', redirect: '/coach' })
  })

  it('matches nothing for an unknown address (the shell sends it Home)', () => {
    expect(matchPath('/nope')).toBeNull()
    expect(matchPath('/')).toBeNull()
  })
})
