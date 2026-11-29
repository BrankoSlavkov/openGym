/** @jsxImportSource @solidjs/web */
// One route's page, and what a location shows (migration-plan.md, S4; App.tsx's Page and
// RoutePage before it).
//
// `under`: the page an edge swipe back is about to return to, drawn beneath the current one
// (index.css .page.under): fixed, at the scroll position it was left at, inert and hidden from
// assistive tech. When the swipe lands it becomes the page in place (same element, same state, no
// second mount, no fade): the styles the gesture painted on it go, and the shell puts the window
// back at that scroll position in the same frame.
import * as stylex from '@stylexjs/stylex'
import {
  createMemo,
  createEffect,
  Errored,
  lazy,
  Loading,
  Match,
  onSettled,
  Switch,
  untrack,
  type Element as SolidElement,
} from 'solid-js'
import { dynamic } from '@solidjs/web'
import { pages } from '../App.styles.ts'
import { useStore } from '../store/useStore.ts'
import { isOn } from '../lib/modules.ts'
import { nav } from '../lib/nav.ts'
import { matchPath, type ViewName } from '../router/app-routes.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { VIEWS, pageWrap } from './react-parts.ts'
import { SOLID_VIEWS } from './solid-views.ts'
// Only drawn when a screen throws: its own chunk (it brings Button and the icon set).
const ScreenFailed = lazy(() => import('./ScreenFailed.solid.tsx').then((m) => ({ default: m.ScreenFailed })))
import type { pageMotion } from '../lib/page-motion.ts'

export interface PageProps {
  path: string
  under: boolean
  scrollY: number
  motion: ReturnType<typeof pageMotion>
  children: SolidElement
}

export function Page(props: PageProps) {
  let el: HTMLDivElement | undefined
  // Fixed at creation: how this page arrived, and whether it started underneath.
  const wasUnder = untrack(() => props.under)
  const arrival = untrack(() => props.motion)
  const transition = !wasUnder && arrival
  const promoted = () => wasUnder && !props.under
  createEffect(
    () => props.under,
    (under) => {
      if (under || !wasUnder || !el) return
      el.style.transform = ''
      el.style.transition = ''
      el.style.visibility = ''
    },
  )
  const layout = () => (props.under ? pages.under : transition ? pages[transition] : null)
  const marker = () => (props.under ? ' under' : transition ? ' v' + transition : '')
  return (
    <div
      ref={(node) => {
        el = node
      }}
      class={'page' + marker() + ' ' + (stylex.attrs(layout()).class ?? '')}
      data-path={props.path}
      data-promoted={promoted() ? '' : undefined}
      aria-hidden={props.under ? 'true' : undefined}
      inert={props.under || undefined}
    >
      <div
        class="page-in"
        style={props.under && props.scrollY ? { transform: `translateY(${-props.scrollY}px)` } : undefined}
      >
        {props.children}
      </div>
    </div>
  )
}

/** Goes to `to` once drawn (as react-router's <Navigate> did, after paint). */
function Redirect(props: { to: string }) {
  onSettled(() => {
    const to = untrack(() => props.to)
    let active = true
    // The router bridge flushes synchronously. Leave the current Solid flush first.
    queueMicrotask(() => {
      if (active) nav(to, { replace: true })
    })
    return () => {
      active = false
    }
  })
  return null
}

type Shown = { view: ViewName; params: Record<string, string> }

/* What one location shows (router/app-routes.ts). A module switched off (Settings → Modules) takes
   its screens with it: the address falls back to Home, as does one that matches nothing. Until boot
   has asked /api/me, the cached user may be from before an admin grant: a reload on /admin waits
   for the answer instead of bouncing to Home. */
export function RoutePage(props: { pathname: string }) {
  const S = useStore.select((s) => s.S)
  const user = useStore.select((s) => s.user)
  const ready = useStore.select((s) => s.ready)
  const decision = createMemo(() => {
    const m = matchPath(props.pathname)
    if (!m) return { go: '/home' } as const
    if (m.gate === 'admin') {
      if (!user()?.admin) return ready() ? ({ go: '/home' } as const) : ({ wait: true } as const)
    } else if (m.gate === 'user') {
      if (!user()) return { go: '/home' } as const
    } else if (m.gate && !isOn(S(), m.gate)) return { go: '/home' } as const
    if (m.redirect) return { go: m.redirect } as const
    if (!m.view) return { go: '/home' } as const
    return { view: m.view, params: m.params } as const
  })
  return (
    <Switch>
      <Match when={'go' in decision() && decision()}>{(d) => <Redirect to={(d() as { go: string }).go} />}</Match>
      <Match when={'view' in decision() && SOLID_VIEWS[(decision() as Shown).view] && decision()}>
        {(d) => {
          // One stable component that follows the view (Solid 2's dynamic()).
          const Screen = dynamic(() => SOLID_VIEWS[(d() as Shown).view])
          return (
            <Errored
              fallback={(err) => (
                <Loading fallback={null}>
                  <ScreenFailed error={err()} />
                </Loading>
              )}
            >
              <Loading fallback={null}>
                <Screen pathname={props.pathname} params={(d() as Shown).params} />
              </Loading>
            </Errored>
          )
        }}
      </Match>
      <Match when={'view' in decision() && decision()}>
        {(d) => {
          const v = () => (d() as Shown).view as keyof typeof VIEWS
          return <ReactIsland component={VIEWS[v()]!} wrap={pageWrap(props.pathname, (d() as Shown).params)} />
        }}
      </Match>
    </Switch>
  )
}
