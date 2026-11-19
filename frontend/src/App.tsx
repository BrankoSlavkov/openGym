import * as stylex from '@stylexjs/stylex'
import { pages } from './App.styles.ts'
import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { DEMO } from './lib/demo.ts'
import { useDailyWebdav } from './lib/use-daily-webdav.ts'
import { hideBoot } from './lib/boot.ts'
import {
  AppRouterProvider,
  PageProvider,
  Navigate,
  useNavigate,
  useLocation,
  useNavigationType,
  useAppRouterInstance,
  type AppLocation,
} from './router/hooks.tsx'
import { matchPath, type ViewName } from './router/routes.ts'
import { createHashAppRouter } from './router/app-router.ts'
import { useStore, type StoreState } from './store/useStore.ts'
import { useUI } from './store/useUI.ts'
import { bindUI } from './components/ui.tsx'
import { setWeightDecimals } from './lib/format.ts'
import { accentValue, applyAccent } from './lib/accent.ts'
import { setPlayOnSilent, setVibrate } from './lib/sound.ts'
import { setKnownBands } from './lib/bands.ts'

import { setNav, notePath, keyBefore } from './lib/nav.ts'

import { applyProfileSteps, profileStep } from './lib/weight-step.ts'
import { stepPlaces } from './lib/progression.ts'

import { installEdgeSwipeBack, BACK_PREVIEW_EVENT } from './lib/edge-swipe-back.ts'
import { pageMotion } from './lib/page-motion.ts'

import CircuitPlayer from './components/CircuitPlayer.tsx'
import { wireCircuit, restoreCircuit } from './store/useCircuit.ts'
import { useWakeLock, wantsWakeLock } from './lib/wakelock.ts'
import { installViewportGuard } from './lib/viewport-guard.ts'
import { installChipDrag } from './lib/hchips.ts'
import { syncPushSubscription } from './lib/push.ts'

import { isOn } from './lib/modules.ts'
import { useTour } from './lib/tour.ts'
import { useTourOffer } from './lib/tour-offer.ts'
import { exitWorkoutEdit } from './sheets.tsx'
import { BrandMark } from './components/BrandLogo.tsx'
import TabBar from './components/TabBar.tsx'
import { startOrPreview, startPickerSheet } from './components/StartSheets.tsx'
import ScrollTopButton from './components/ScrollTopButton.tsx'
import ErrorBoundary from './components/ErrorBoundary.tsx'
import Modals from './components/Modals.tsx'
import Toast from './components/Toast.tsx'
import SyncBanner from './components/SyncBanner.tsx'
import RestTimer from './components/RestTimer.tsx'
import TimerFlash from './components/TimerFlash.tsx'
import { WrappedLayer } from './components/WrappedEntry.tsx'
import { openDeviceLinkRedeem } from './components/Passkeys.tsx'

import { useRoutineLinks } from './components/RoutineShare.tsx'
import Login from './views/Login.tsx'

import Home from './views/Home.tsx'
import { tintCss } from './lib/streak-icons.ts'
import Plan from './views/Plan.tsx'
import Workout from './views/Workout.tsx'

// Screens most sessions never open (the Coach, the admin dashboard, photos, measurements, the
// balance check) are their own chunks rather than part of the code every start parses: ~200 KB
// of the main bundle. The service worker caches the chunks for offline use. Fetching them when
// the app first goes idle lets these screens render immediately on later visits.
type ScreenModule = { default: ComponentType }
const views: (() => Promise<ScreenModule>)[] = []
function lazyView(load: () => Promise<ScreenModule>) {
  let View: ComponentType | null = null
  const fetchIt = () =>
    load().then((m) => {
      View = m.default
      return m
    })
  const Lazy = lazy(fetchIt)
  views.push(fetchIt)
  return function LazyView() {
    return View ? (
      <View />
    ) : (
      <Suspense fallback={null}>
        <Lazy />
      </Suspense>
    )
  }
}
const Admin = lazyView(() => import('./views/Admin.tsx'))
const CoachChat = lazyView(() => import('./views/CoachChat.tsx'))
const Connect = lazyView(() => import('./views/Connect.tsx'))
const Measurements = lazyView(() => import('./views/Measurements.tsx'))
const CoachIntake = lazyView(() => import('./views/CoachIntake.tsx'))
const Assistants = lazyView(() => import('./views/Assistants.tsx'))
const StructuralBalance = lazyView(() => import('./views/StructuralBalance.tsx'))
const Tools = lazyView(() => import('./views/Tools.tsx'))
const Journal = lazyView(() => import('./views/Journal.tsx'))
const ProgressPhotos = lazyView(() => import('./views/ProgressPhotos.tsx'))
// The trainer dashboard (docs/TRAINERS.md): only for sessions that train someone or lead a gym.
const Trainer = lazyView(() => import('./views/Trainer.tsx'))
// The tabs and screens past Home (Stats, History, the Library, Settings, ...) as well: a start
// only needs Home, and these are fetched right behind it the same way.
const RoutineEdit = lazyView(() => import('./views/RoutineEdit.tsx'))
const Programmes = lazyView(() => import('./views/Programmes.tsx'))
const ProgrammeEdit = lazyView(() => import('./views/Programmes.tsx').then((m) => ({ default: m.ProgrammeEdit })))
const Stats = lazyView(() => import('./views/Stats.tsx'))
const History = lazyView(() => import('./views/History.tsx'))
const Library = lazyView(() => import('./views/Library.tsx'))
const Muscles = lazyView(() => import('./views/Muscles.tsx'))
// The community library of the server (views/Community.tsx): only with LIBRARY=on and the module on.
const Community = lazyView(() => import('./views/Community.tsx'))
const SettingsRoute = lazyView(() => import('./views/Settings.tsx').then((m) => ({ default: m.SettingsRoute })))
// What each route in router/routes.ts draws.
const VIEWS = {
  Home,
  Plan,
  RoutineEdit,
  Programmes,
  ProgrammeEdit,
  Workout,
  Stats,
  History,
  Library,
  Muscles,
  Community,
  StructuralBalance,
  Tools,
  Journal,
  ProgressPhotos,
  Measurements,
  Connect,
  Assistants,
  Settings: SettingsRoute,
  CoachChat,
  CoachIntake,
  Admin,
  Trainer,
} satisfies Record<ViewName, ComponentType>
// The app tour's overlay (components/Tour.tsx): fetched when it opens, never before.
const loadTour = () => import('./components/Tour.tsx')
const Tour = lazy(loadTour)
let viewsPrefetched = false
const prefetchViews = () => {
  if (viewsPrefetched) return
  viewsPrefetched = true
  const run = () => {
    for (const f of views) f().catch(() => {})
  }
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 1500)
}

// last known scrollY per route, so back-navigation can put the page where it was
const scrollPositions = new Map<string, number>()

bindUI(useUI) // lets the shared controls open sheets without importing the store at module scope

// theme === 'system' follows the OS/browser preference instead of a fixed choice.
type Theme = StoreState['S']['theme']
const resolveTheme = (theme: Theme) =>
  theme === 'light' || theme === 'dark'
    ? theme
    : window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'

function applyPrefs(theme: Theme, accent: ReturnType<typeof accentValue>) {
  const de = document.documentElement
  const resolved = resolveTheme(theme)
  de.dataset.theme = resolved
  applyAccent(de, accent, resolved)
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = resolved === 'light' ? '#f2f2f7' : '#000000'
}

function Shell() {
  const navigate = useNavigate()
  const loc = useLocation()
  const navType = useNavigationType()
  const { S, user, ready } = useStore()
  // iOS: whether timer sounds get past the ring/silent switch (Settings → Sounds). Page-level,
  // so it is applied here on load and on change rather than at each beep.
  useEffect(() => {
    setPlayOnSilent(!!S.soundOnSilent)
  }, [S.soundOnSilent])
  // The band names the set lines read (lib/bands.ts), in step before this render's set lines.
  setKnownBands(S.bands)
  // Settings → Vibrate, the same way: one page-level switch rather than a check at each buzz.
  useEffect(() => {
    setVibrate(S.vibrate !== false)
  }, [S.vibrate])
  // Backup to WebDAV (#582): this device's daily copy, when one is set up (lib/webdav-run.ts).
  useDailyWebdav(ready && !DEMO)
  // A circuit's clock that was running before a reload carries on from where it is now.
  useEffect(() => {
    if (!ready) return
    wireCircuit()
    restoreCircuit()
  }, [ready])
  // Back from "Sign in with OpenRouter" on the admin card (lib/openrouter-signin.ts): the code in
  // the address is traded for the key, which becomes the instance's OpenRouter key. Admin only,
  // English like the rest of the admin card.
  useEffect(() => {
    if (!user?.admin) return
    import('./lib/openrouter-signin.ts')
      .then(async (m) => {
        if (!m.isWebReturn()) return
        const { api } = await import('./lib/api.ts')
        const r = await m
          .finishWebSignIn({
            save: async (key) => {
              await api('/api/admin/coach/connect', {
                method: 'POST',
                body: JSON.stringify({
                  provider: 'openrouter',
                  type: 'apikey',
                  token: key,
                  account: 'OpenRouter sign-in',
                }),
              })
              await api('/api/admin/coach/config', { method: 'POST', body: JSON.stringify({ provider: 'openrouter' }) })
            },
          })
          .catch((e) => ({ ok: false, error: e.message }))
        useUI
          .getState()
          .toast(r.ok ? 'Signed in with OpenRouter. The Coach uses it now.' : 'OpenRouter sign-in failed: ' + r.error)
        navigate('/admin', { replace: true })
      })
      .catch(() => {})
  }, [user?.admin])
  const isGuest = useStore((s) => s.isGuest())

  useEffect(() => {
    setNav(navigate)
  }, [navigate])
  const lastEditPath = useRef(loc.pathname)
  // Any in-app route exit, browser back included, returns to the persisted draft and asks for a
  // save decision. Reload needs no prompt because the draft itself is already in local storage.
  useEffect(() => {
    const previous = lastEditPath.current
    lastEditPath.current = loc.pathname
    // The live store, not this render's S: a save that just closed the editor may not have
    // reached this render yet, and asking again would offer to delete the workout it saved.
    if (previous !== '/workout' || !useStore.getState().S.active?.editingWorkoutId || loc.pathname === '/workout')
      return
    const destination = loc.pathname + loc.search
    navigate('/workout', { replace: true })
    exitWorkoutEdit(() => navigate(destination, { replace: true }))
  }, [loc.pathname, loc.search, S.active?.editingWorkoutId, navigate])
  const accent = accentValue(S)
  useEffect(() => {
    applyPrefs(S.theme, accent)
  }, [S.theme, accent])
  // Settings → Icons: openGym's own or the emoji (components/Glyph.tsx).
  useEffect(() => {
    document.documentElement.dataset.icons = S.icons === 'emoji' ? 'emoji' : 'opengym'
  }, [S.icons])
  // Settings → Icons → your own streak flame and freeze: the tints around them come from their
  // colour (lib/streak-icons.ts tintCss), one <style> per page, emptied on Reset to default.
  const ownTints = tintCss({ flameIcon: S.flameIcon, freezeIcon: S.freezeIcon })
  useEffect(() => {
    let el = document.getElementById('streak-icon-tints')
    if (!ownTints) {
      el?.remove()
      return
    }
    if (!el) {
      el = document.createElement('style')
      el.id = 'streak-icon-tints'
      document.head.appendChild(el)
    }
    el.textContent = ownTints
  }, [ownTints])
  // Sounds of one's own (lib/user-sounds.ts) are wanted at the end of a rest, maybe with no
  // network and the screen off: their files come down to this device as soon as they are known,
  // not when they are first played. A missing one plays the chime meanwhile.
  useEffect(() => {
    if (!ready || !Array.isArray(S.sounds) || !S.sounds.length) return
    import('./lib/user-sounds-files.ts').then((m) => m.ensureSoundFiles(S)).catch(() => {})
  }, [ready, S.sounds])
  // 'system' needs to react live if the OS theme flips while the app is open, not just on
  // the next mount — a fixed 'dark'/'light' choice never re-fires this since matchMedia
  // isn't consulted for those.
  useEffect(() => {
    if (S.theme !== 'system' || !window.matchMedia) return
    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyPrefs(S.theme, accent)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [S.theme, accent])
  // A module-level display setting, pushed when it changes (#139).
  // The profile's weight step (Settings → Weight step, lib/weight-step.ts) stands in for each lift's
  // default step. Set while the shell renders, before the screens under it work out a step, and
  // cheap enough to repeat. A step that needs two places (0.25) shows weights with two as well, or
  // 52.25 would read 52.3.
  applyProfileSteps(S)
  const ownStep = profileStep(S)
  useEffect(() => {
    setWeightDecimals(ownStep && stepPlaces(ownStep) >= 2 ? 2 : S.wdec)
  }, [S.wdec, ownStep])
  // Forward navigation starts at the top; going back lands where you left off.
  // The position is recorded from scroll events rather than read at route
  // change, because by then a shorter page may already have clamped it.
  const pathRef = useRef<string | null>(null)
  // iOS leaves the page displaced after the keyboard goes away (see lib/viewport-guard.ts).
  useEffect(() => installViewportGuard(), [])
  // Click-drag a horizontal chip strip to scroll it sideways (lib/hchips.ts) — on a desktop
  // browser there's otherwise no way to reach the filters past the edge.
  useEffect(() => installChipDrag(), [])
  // Once per signed-in boot, hand the server this browser's push subscription again (see
  // lib/push.ts): a subscription the instance lost is back before the next reminder is due,
  // with nobody having to visit Settings.
  useEffect(() => {
    if (!user || !ready) return
    syncPushSubscription().catch(() => {})
  }, [user?.id, ready])
  // Opened from a device-link QR code (#95): once boot knows who is here, the sheet that redeems
  // it opens by itself — over the sign-in screen, or over the app for a guest or a signed-in
  // browser. Once per visit; closed, the code stays for the sign-in screen's own button.
  const linkCode = useStore((s) => s.linkCode)
  const linkOffered = useRef(false)
  useEffect(() => {
    if (!ready || !linkCode || linkOffered.current) return
    linkOffered.current = true
    openDeviceLinkRedeem()
  }, [ready, linkCode])
  useEffect(() => {
    const onScroll = () => {
      // Modals pins the body while a sheet is open; scrollY is 0 then, not a position.
      if (document.body.style.position === 'fixed') return
      if (pathRef.current !== null) scrollPositions.set(pathRef.current, window.scrollY)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  // The edge swipe back (lib/edge-swipe-back.ts) asks for the page it goes back to underneath
  // while the finger moves (`preview`), and says where it is going as it lets go (`returning`):
  // that page comes back where it was scrolled to.
  const [preview, setPreview] = useState<string | null>(null)
  const returning = useRef<string | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      const detail: unknown = e instanceof CustomEvent ? e.detail : null
      if (!detail || typeof detail !== 'object') return
      if ('commit' in detail) returning.current = typeof detail.commit === 'string' ? detail.commit : null
      else setPreview('path' in detail && typeof detail.path === 'string' ? detail.path || null : null)
    }
    window.addEventListener(BACK_PREVIEW_EVENT, on)
    return () => window.removeEventListener(BACK_PREVIEW_EVENT, on)
  }, [])
  // A tap on the page's own back button lands the same way. Its push used to open the page at the
  // top, so Stats scrolled down, then Structural balance and back, started over, while the swipe,
  // which presses this very button, came back to where it was. Capture phase, so this is known
  // before the button's own handler navigates.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return
      const to = e.target.closest('#app > .page:not(.under) [data-back]')?.getAttribute('data-back')
      if (to) returning.current = to
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  // Any navigation ends a preview: promoted (it is the page now) or not needed any more.
  useEffect(() => {
    setPreview(null)
  }, [loc.pathname])
  useLayoutEffect(() => {
    const first = pathRef.current === null
    const samePath = pathRef.current === loc.pathname
    pathRef.current = loc.pathname
    notePath(loc.pathname, loc.key)
    if (returning.current && returning.current === loc.pathname && !first) {
      returning.current = null
      const y = scrollPositions.get(loc.pathname) || 0
      // Promoted from the preview it is laid out already: back at y in this same frame. A page
      // mounted fresh (no preview) needs its layout pass first, as a POP does.
      if (document.querySelector('#app > .page[data-promoted]')) {
        window.scrollTo(0, y)
        return
      }
      const frame = window.requestAnimationFrame(() => window.scrollTo(0, y))
      return () => window.cancelAnimationFrame(frame)
    }
    returning.current = null
    // A fresh load arrives as a POP with nothing remembered. It goes to the top like any new
    // route — now, not a frame later: that frame landed on top of a scroll a view made on mount
    // (the superset card centring its row, views/Workout.tsx), and a smooth scroll cut off by a
    // scrollTo is simply gone.
    // Remembered as the top too. When the window is at the top already no scroll event comes, and
    // a back to this page would land where an earlier visit had left it.
    if (navType !== 'POP' || first) {
      window.scrollTo(0, 0)
      scrollPositions.set(loc.pathname, 0)
      return
    }
    // A POP that stays on the route we are on is not a back-navigation: it is the history
    // entry a sheet pushed (Modals.tsx, #63) being unwound as the sheet closes. Nothing new
    // mounted, Modals puts the page back where it was itself, and a view that scrolled on
    // purpose because the sheet closed — the workout list going to the current exercise after
    // ⋯ → Layout → List (#224) — must not be dragged back to a position recorded before that
    // scroll's event had even been dispatched.
    if (samePath) return
    const y = scrollPositions.get(loc.pathname) || 0
    // the restored view needs a layout pass before it is tall enough to scroll to y
    const frame = window.requestAnimationFrame(() => window.scrollTo(0, y))
    return () => window.cancelAnimationFrame(frame)
  }, [loc.pathname, navType])
  // bound to the workout, not to the route — checking Stats mid-session keeps the screen on
  useWakeLock(wantsWakeLock(S))
  // A running workout has the whole screen (v1.3.11): no tab bar, and the rest bar docks to the
  // bottom edge in its place. Its header's ⌄ goes back to the app, where the tab bar's Resume
  // brings it back. Finishing stays in the workout's own header and list, not in a bottom button
  // (owner, 2026-10-14: the bottom Complete / Finish button of #563 is gone again).
  const inWorkout = loc.pathname === '/workout' && !!S.active
  useEffect(() => {
    document.body.classList.toggle('no-tabbar', inWorkout)
    return () => document.body.classList.remove('no-tabbar')
  }, [inWorkout])
  // The chat owns the bottom of the screen as well: its composer sits where the tabs would be.
  // The first-launch card has no tabs either: they changed the route behind it.
  const noTabs = inWorkout || loc.pathname === '/coach'

  const authed = !!user || isGuest
  // The first setup is through (sign-in or "Use on this device"): "Want a 1-minute tour?" once, on a profile with nothing logged yet, or "Finish the
  // tour?" once after one was closed halfway (lib/tour.ts). In the first idle moment after the
  // screen settles (lib/tour-offer.ts): never over a sheet, a dialog or a workout, never right
  // after a tap, and only once the copy is the account's own.
  const tour = useTour()
  const setupDone = authed && ready
  // A friend's routine link (components/RoutineShare.tsx): the same wait for the setup.
  useRoutineLinks(setupDone)
  useTourOffer(setupDone, loadTour)
  // The boot screen in index.html covers the start; it goes once there is something to show.
  useEffect(() => {
    if (ready || authed) hideBoot()
  }, [ready, authed])
  if (!ready && !authed)
    return (
      <div id="app">
        <div style={{ paddingTop: '44vh', display: 'flex', justifyContent: 'center' }}>
          <BrandMark height={28} />
        </div>
      </div>
    )

  const view = (l: AppLocation) => (!authed ? <Login /> : <RoutePage pathname={l.pathname} S={S} user={user} ready={ready} />)
  const previewPath = preview && preview !== loc.pathname && authed ? preview : null

  return (
    <>
      {/* One page per route, keyed on it: a view that throws is contained, and switching tabs
          re-mounts the boundary, so the tab bar is always a way out. While an edge swipe back
          is under way the page it goes back to sits underneath (Page `under`), and as the swipe
          lands it simply stays: same key, same parent, so React keeps it instead of mounting
          the route again. */}
      <div id="app">
        <Page key={loc.pathname} loc={loc} render={view} motion={pageMotion(pathRef.current, loc.pathname, navType)} />
        {previewPath && (
          <Page
            key={previewPath}
            loc={previewLoc(previewPath)}
            render={view}
            under
            scrollY={scrollPositions.get(previewPath) || 0}
          />
        )}
      </div>
      {/* Outside #app: the view's fade-in animates a transform, and a fixed element inside it
          would ride along with the page for the length of it. Decides for itself when to show —
          including on the sign-in screen, when the server has just ended the session. */}
      <SyncBanner />
      {!noTabs && <TabBar onStart={startOrPreview} onPick={startPickerSheet} />}
      {!noTabs && authed && <ScrollTopButton off={loc.pathname === '/workout'} path={loc.pathname} />}
      <RestTimer />
      {/* A circuit's clock, the whole screen (lib/circuit.ts): opened from its card in the workout. */}
      <CircuitPlayer />
      <Modals />
      <Toast />
      <TimerFlash />
      {tour && authed && (
        <Suspense fallback={null}>
          <Tour />
        </Suspense>
      )}
      {/* Your year in openGym (components/WrappedEntry.tsx): nothing loaded until it is opened. */}
      {authed && isOn(S, 'motivation') && <WrappedLayer ready={setupDone} />}
    </>
  )
}

/* What one location shows (router/routes.ts). A module switched off (Settings → Modules,
   lib/modules.js) takes its screens with it: the address falls back to Home, as does one that
   matches nothing. The data stays where it is. Until boot has asked /api/me, the cached user may
   be from before an admin grant (or there is none yet): a reload on /admin waits for the answer
   instead of bouncing to Home. */
type RoutePageProps = Pick<StoreState, 'S' | 'user' | 'ready'> & { pathname: string }
function RoutePage({ pathname, S, user, ready }: RoutePageProps) {
  const router = useAppRouterInstance()
  const m = matchPath(router, pathname)
  const home = <Navigate to="/home" replace />
  if (!m) return home
  if (m.gate === 'admin') {
    if (!user?.admin) return ready ? home : null
  } else if (m.gate === 'user') {
    if (!user) return home
  } else if (m.gate && !isOn(S, m.gate)) return home
  if (m.redirect) return <Navigate to={m.redirect} replace />
  if (!m.view) return home
  const View = VIEWS[m.view]
  return (
    <PageProvider pathname={pathname} params={m.params}>
      <View />
    </PageProvider>
  )
}

// The location the page underneath renders with: the entry it will be, when history knows it.
const previewLoc = (pathname: string): AppLocation => ({
  pathname,
  search: '',
  hash: '',
  state: null,
  key: keyBefore(pathname) || 'back-preview',
})

/* One route's page. `under`: the page an edge swipe back is about to return to, drawn beneath
   the current one (index.css .page.under): fixed, at the scroll position it was left at, inert
   and hidden from assistive tech, so nothing in it can be tapped, focused or read out while it
   only shows. When the swipe lands it becomes the page in place (same element, same state, no
   second mount, no fade): the styles the gesture painted on it go, and App puts the window back
   at that scroll position in the same frame. */
interface PageProps {
  loc: AppLocation
  render: (location: AppLocation) => ReactNode
  under?: boolean
  scrollY?: number
  motion?: ReturnType<typeof pageMotion>
}
function Page({ loc, render, under = false, scrollY = 0, motion = 'fade' }: PageProps) {
  const ref = useRef<HTMLDivElement>(null)
  const wasUnder = useRef(under)
  const arrival = useRef(motion)
  const promoted = wasUnder.current && !under
  useLayoutEffect(() => {
    if (under || !wasUnder.current) return
    const el = ref.current
    if (el) {
      el.style.transform = ''
      el.style.transition = ''
      el.style.visibility = ''
    }
  }, [under])
  const transition = !wasUnder.current && arrival.current
  const layout = under ? pages.under : transition && pages[transition]
  const marker = under ? ' under' : transition ? ' v' + transition : ''
  return (
    <div
      ref={ref}
      className={'page' + marker + ' ' + (stylex.props(layout).className || '')}
      data-path={loc.pathname}
      data-promoted={promoted ? '' : undefined}
      aria-hidden={under || undefined}
      inert={under || undefined}
    >
      <div className="page-in" style={under && scrollY ? { transform: `translateY(${-scrollY}px)` } : undefined}>
        <ErrorBoundary>{render(loc)}</ErrorBoundary>
      </div>
    </div>
  )
}

export default function App() {
  // One router per mount, reading the address as it is then (the hash history's listeners go with it).
  const [router] = useState(createHashAppRouter)
  useEffect(() => () => router.history.destroy(), [router])
  const boot = useStore((s) => s.boot)

  useEffect(() => {
    void boot()
  }, [boot])
  useEffect(() => {
    prefetchViews()
  }, [])
  // iOS: swipe from the left edge for the page's own back button (lib/edge-swipe-back.ts)
  useEffect(() => installEdgeSwipeBack(), [])
  return (
    <AppRouterProvider router={router}>
      <Shell />
    </AppRouterProvider>
  )
}
