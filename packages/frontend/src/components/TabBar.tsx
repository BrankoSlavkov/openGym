/** @jsxImportSource @solidjs/web */
// The tab bar (migration-plan.md, A3): four tabs and Start in the middle, drawn by App.solid.tsx
// wherever a running workout or the Coach chat does not own the screen. A Solid component runs
// once, so the buttons are the same DOM nodes for the bar's whole life: focus, the :active tint
// and any transition survive the once-a-second store writes of a rest.
import { createMemo, Show } from 'solid-js'
import type { RoutineId } from '../lib/domain-types.ts'
import { nav } from '../lib/nav.ts'
import { retapTab } from '../lib/scroll-top.ts'
import { locationStateString } from '../router/location-state.ts'
import { useAppLocation } from '../router/solid-location.solid.ts'
import { useStore } from '../store/useStore.ts'
import Icon from './shell-icon.solid.tsx'
import Elapsed from './Elapsed.solid.tsx'
import { createConnectionTrouble } from './create-connection.solid.ts'
import { isRunning, parentTab, START_HOLD_MS, startLabel, startTarget, tabOf } from './tab-bar-core.ts'

export { START_HOLD_MS } from './tab-bar-core.ts'

function Tab(props: {
  active: boolean
  icon: string
  label: string
  onClick: () => void
  dot?: boolean
  tour: string
}) {
  return (
    <button
      class={props.active ? 'on' : ''}
      onClick={() => props.onClick()}
      data-tour={props.tour}
      aria-label={props.dot ? props.label + ', ' + 'Connection problem' : undefined}
    >
      <span class="tab-ic">
        <Icon name={props.icon} />
        <Show when={props.dot}>
          <span class="tab-dot" aria-hidden="true" />
        </Show>
      </span>
      <span>{props.label}</span>
    </button>
  )
}

export interface TabBarProps {
  onStart: (ids: RoutineId[]) => void
  onPick?: () => void
}

export default function TabBar(props: TabBarProps) {
  const loc = useAppLocation()
  const S = useStore.select((s) => s.S)
  const signedIn = useStore.select((s) => !!s.user || s.isGuest())
  // With the connection banner switched off, a sync problem shows as a dot on Home, the tab
  // Settings lives under (#369, #330).
  const trouble = createConnectionTrouble()
  const cur = createMemo(() => tabOf(loc().pathname))
  const parent = createMemo(() => parentTab(cur(), locationStateString(loc(), 'from')))
  const on = (k: string) => cur() === k || parent() === k
  const running = () => isRunning(S(), cur())

  // Root tabs are peers in browser history. The tab you are already on takes you to the top of
  // its page instead (lib/scroll-top.ts).
  const switchTab = (path: string) => {
    const l = loc()
    if (l.pathname !== path || l.search) nav(path, { replace: true })
    else retapTab(path)
  }

  // The pending long-press timer, or 'fired' once it opened the picker.
  let hold: ReturnType<typeof setTimeout> | 'fired' | null = null
  const startWorkout = () => {
    // The press was held: the picker is open already, and this click is its release.
    if (hold === 'fired') {
      hold = null
      return
    }
    const target = startTarget(useStore.getState().S, !!props.onPick)
    if (target === 'pick') props.onPick?.()
    else if (target) props.onStart(target)
    else nav('/workout')
  }
  // A long press on Start opens the picker (#930): today's plan on top, everything else below.
  // A tap still does what Start always did. Only with no workout running.
  const holdStart = () => {
    if (useStore.getState().S.active || !props.onPick) return
    if (hold !== 'fired' && hold !== null) clearTimeout(hold)
    hold = setTimeout(() => {
      hold = 'fired'
      try {
        navigator.vibrate?.(10)
      } catch {
        /* no vibration here */
      }
      props.onPick?.()
    }, START_HOLD_MS)
  }
  const holdEnd = () => {
    if (hold !== 'fired') {
      if (hold !== null) clearTimeout(hold)
      hold = null
    }
  }

  return (
    <Show when={signedIn()}>
      <nav id="tabbar">
        <Tab
          active={on('home')}
          icon="house"
          label="Home"
          dot={trouble()}
          onClick={() => switchTab('/home')}
          tour="tab-home"
        />
        <Tab active={on('plan')} icon="calendar" label="Plan" onClick={() => switchTab('/plan')} tour="tab-plan" />
        {/* On the workout screen itself there is nothing to resume, so the button reads as the
            tab it is and stays lit (#29); anywhere else it brings you back to the exercise you
            were on: the marker is kept in S.active.cur and never moves on its own (#21). The
            glyph is always play: start and resume are one concept, and an exercise is a dumbbell.
            A live session you stepped away from shows its running time instead of a word, the
            button still named Resume; a past workout being edited or logged after the fact has no
            clock to run. */}
        <button
          data-tour="start"
          class={'start' + (S().active ? ' rec' : '') + (S().active && cur() === 'workout' ? ' on' : '')}
          onClick={startWorkout}
          onPointerDown={holdStart}
          onPointerUp={holdEnd}
          onPointerLeave={holdEnd}
          onPointerCancel={holdEnd}
          onContextMenu={(e) => {
            if (!useStore.getState().S.active && props.onPick) e.preventDefault()
          }}
          aria-label={running() ? 'Resume' : undefined}
        >
          <span class="cir">
            <Icon name="play" />
          </span>
          <Show when={running() && S().active} fallback={<span>{startLabel(S(), cur())}</span>}>
            {(active) => (
              <span class="tab-time">
                <Elapsed start={active().start ?? 0} pausedAt={active().pausedAt} />
              </span>
            )}
          </Show>
        </button>
        <Tab active={on('stats')} icon="chart" label="Stats" onClick={() => switchTab('/stats')} tour="tab-stats" />
        <Tab
          active={on('library')}
          icon="dumbbell"
          label="Exercises"
          onClick={() => switchTab('/library')}
          tour="tab-library"
        />
      </nav>
    </Show>
  )
}
