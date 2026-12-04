// The app's shell, in Solid (migration-plan.md, S4). It owns the router (@solidjs/router, hash
// history) and draws the page itself rather than through an outlet: during an edge swipe back the
// page underneath is drawn at its own location next to the current one.
import { createEffect, createSignal, For, lazy, onCleanup, onSettled, Show, untrack } from 'solid-js'
import { useStore } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { useCircuit } from './store/useCircuit.ts'
import { isOn } from './lib/modules.ts'
import { setNav } from './lib/nav.ts'
import { pageMotion } from './lib/page-motion.ts'
import { installEdgeSwipeBack } from './lib/edge-swipe-back.ts'
import { createAppRouter } from './router/app-routes.ts'
import { appHashHistory } from './router/app-history.ts'
import { createBridgeStore, parseTo, setAppLocationStore, type LocationSnapshot } from './router/location-store.ts'
import { RouterBridge } from './router/RouterBridge.tsx'
import Modals from './components/Modals.tsx'
import { Page, RoutePage } from './shell/Page.tsx'
import { createAppPrefs } from './shell/create-app-prefs.ts'
import { createScrollMemory } from './shell/create-scroll-memory.ts'
import { createShellEffects } from './shell/create-shell-effects.ts'
import TabBar from './components/TabBar.tsx'
import SyncBanner from './components/SyncBanner.tsx'
import ScrollTopButton from './components/ScrollTopButton.tsx'
import TimerFlash from './components/TimerFlash.tsx'
import { BrandMark } from './components/BrandLogo.tsx'
import { SignedOut } from './shell/SignedOut.tsx'
import { createShellWork } from './shell/create-shell-work.ts'
import { createTour } from './primitives/create-tour.ts'
import WrappedLayer from './components/WrappedLayer.tsx'
import { prefetchViews } from './shell/views.ts'
import { signInAgain } from './components/account/server-leave.ts'
import { startOrPreview, startPickerSheet } from './components/start/start-sheets.ts'

type BridgeStore = ReturnType<typeof createBridgeStore>

const loadToast = () => import('./components/Toast.tsx')
const Toast = lazy(loadToast)
// The rest bar and the circuit player (and the Lucide icons they draw): out of the first load too.
const loadRestTimer = () => import('./components/RestTimer.tsx')
const RestTimer = lazy(loadRestTimer)
const loadCircuitPlayer = () => import('./components/CircuitPlayer.tsx')
const CircuitPlayer = lazy(loadCircuitPlayer)
// The app tour's overlay (components/Tour.tsx): fetched when it opens, never before.
const loadTour = () => import('./components/Tour.tsx')
const Tour = lazy(loadTour)

function Shell(props: { store: BridgeStore }) {
  // The location as the bridge publishes it: path and how we got there, together.
  const [snap, setSnap] = createSignal<LocationSnapshot>(
    untrack(() => props.store.getSnapshot()),
    {
      ownedWrite: true,
    },
  )
  onCleanup(props.store.subscribe(() => setSnap(props.store.getSnapshot())))
  const pathname = () => snap().location.pathname

  const S = useStore.select((s) => s.S)
  const ready = useStore.select((s) => s.ready)
  const hasUser = useStore.select((s) => !!s.user)
  const isGuest = useStore.select((s) => s.isGuest())
  const authed = () => hasUser() || isGuest()
  // A running workout has the whole screen (no tab bar); the chat owns the bottom of the screen too.
  const inWorkout = () => pathname() === '/workout' && !!S().active
  const noTabs = () => inWorkout() || pathname() === '/coach'

  // The toast's code: wanted at the first toast, fetched ahead once the app is idle.
  const [toastWanted, setToastWanted] = createSignal(false, { ownedWrite: true })
  const toastMsg = useUI.select((s) => s.toastMsg)
  createEffect(
    () => !!toastMsg(),
    (any) => {
      if (any) setToastWanted(true)
    },
  )
  // The timers' code: wanted when a clock first runs (or the circuit player opens), else when idle.
  const [timersWanted, setTimersWanted] = createSignal(false, { ownedWrite: true })
  const clockOn = useUI.select((s) => !!(s.timer || s.work || s.countIn))
  const circuitOpen = useCircuit.select((s) => s.open)
  createEffect(
    () => clockOn() || circuitOpen(),
    (any) => {
      if (any) setTimersWanted(true)
    },
  )
  onSettled(() => {
    let active = true
    const idle = () => {
      loadToast()
        .then(() => {
          if (active) setToastWanted(true)
        })
        .catch(() => {})
      Promise.all([loadRestTimer(), loadCircuitPlayer()])
        .then(() => {
          if (active) setTimersWanted(true)
        })
        .catch(() => {})
    }
    if (typeof globalThis.requestIdleCallback === 'function') {
      const id = globalThis.requestIdleCallback(idle, { timeout: 4000 })
      return () => {
        active = false
        globalThis.cancelIdleCallback(id)
      }
    }
    const timer = setTimeout(idle, 1500)
    return () => {
      active = false
      clearTimeout(timer)
    }
  })

  createAppPrefs()
  // The daily WebDAV copy, the wake lock, routine links and the tour offer.
  createShellWork({ ready, authed, loadTour })
  const tour = createTour()
  createShellEffects({ snap, navigate: props.store.navigate, authed, inWorkout })
  const scroll = createScrollMemory(snap)

  // The current page, and during an edge swipe the page it goes back to, underneath. Keyed by path:
  // when the swipe lands, the preview becomes the page in place (same element, same state).
  const pagePaths = () => {
    const cur = pathname()
    const p = scroll.preview()
    return p && p !== cur && authed() ? [cur, p] : [cur]
  }

  return (
    <Show
      when={ready() || authed()}
      fallback={
        <div id="app">
          <div style={{ 'padding-top': '44vh', display: 'flex', 'justify-content': 'center' }}>
            <BrandMark height={28} />
          </div>
        </div>
      }
    >
      <div id="app">
        <For each={pagePaths()}>
          {(path) => (
            <Page
              path={path}
              under={path !== pathname()}
              scrollY={path !== pathname() ? scroll.scrollOf(path) : 0}
              motion={untrack(() => pageMotion(scroll.lastPath(), path, snap().navType))}
            >
              <Show when={authed()} fallback={<SignedOut />}>
                <RoutePage pathname={path} />
              </Show>
            </Page>
          )}
        </For>
      </div>
      {/* Outside #app: the view's fade-in animates a transform, and a fixed element inside it would
          ride along. Decides for itself when to show, including on the sign-in screen. */}
      <SyncBanner signIn={signInAgain} />
      <Show when={!noTabs()}>
        <TabBar onStart={startOrPreview} onPick={startPickerSheet} />
      </Show>
      <Show when={!noTabs() && authed()}>
        <ScrollTopButton off={pathname() === '/workout'} path={pathname()} />
      </Show>
      <Show when={timersWanted()}>
        <RestTimer />
        <CircuitPlayer />
      </Show>
      <Modals />
      {/* The toast (Sonner) loads with the first toast, or when the app goes idle: not in the first load. */}
      <Show when={toastWanted()}>
        <Toast />
      </Show>
      <TimerFlash />
      <Show when={tour() && authed()}>
        <Tour />
      </Show>
      <Show when={authed() && isOn(S(), 'motivation')}>
        <WrappedLayer ready={authed() && ready()} />
      </Show>
    </Show>
  )
}

export default function App() {
  const here = parseTo(window.location.hash.slice(1) || '/')
  const store = createBridgeStore({ ...here, state: null, key: 'default' })
  // Screens read the location from this store; sheet flows navigate through it (lib/nav.ts).
  setAppLocationStore(store)
  setNav(store.navigate)
  const Router = createAppRouter(appHashHistory())
  onSettled(() => {
    void useStore.getState().boot()
    prefetchViews()
    // iOS: swipe from the left edge for the page's own back button (lib/edge-swipe-back.ts).
    return installEdgeSwipeBack()
  })
  return (
    <Router>
      {() => (
        <>
          <RouterBridge store={store} />
          <Shell store={store} />
        </>
      )}
    </Router>
  )
}
