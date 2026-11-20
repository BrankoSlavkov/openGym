import { useRef } from 'react'
import type { RoutineId } from '../lib/domain-types.ts'
import { useLocation, useNavigate } from '../router/hooks.tsx'
import { locationStateString } from '../router/location-state.ts'
import { useStore } from '../store/useStore.ts'
import { effectiveRoutineIds, effectiveRoutines } from '../lib/history.ts'
import { todayISO } from '../lib/format.ts'
import { dayApart, nextSessionIds } from '../lib/day-sessions.ts'
import Icon from './Icon.tsx'
import Elapsed from './Elapsed.tsx'
import { useConnectionTrouble } from './SyncBanner.tsx'
import { retapTab } from '../lib/scroll-top.ts'

// Module scope, not TabBar's render body. Declared inside it, `Tab` was a new function on every
// render, so React saw a different component type each time and threw the button away and built a
// fresh one — on a bar that is fixed on screen, and once a second for the whole of a rest. The
// state it took with it is the DOM node itself: focus, the :active tint, any in-flight transition.
interface TabProps {
  active: boolean
  icon: string
  label: string
  onClick: () => void
  dot?: boolean
  tour: string
}

function Tab({ active, icon, label, onClick, dot, tour }: TabProps) {
  return (
    <button
      className={active ? 'on' : ''}
      onClick={onClick}
      data-tour={tour}
      aria-label={dot ? label + ', ' + 'Connection problem' : undefined}
    >
      <span className="tab-ic">
        <Icon name={icon} />
        {dot && <span className="tab-dot" aria-hidden="true" />}
      </span>
      <span>{label}</span>
    </button>
  )
}

// How long a press on Start is held before it opens the picker instead (#930).
export const START_HOLD_MS = 450

export interface TabBarProps {
  onStart: (ids: RoutineId[]) => void
  onPick?: () => void
}

export default function TabBar({ onStart, onPick }: TabBarProps) {
  const nav = useNavigate()
  // The pending long-press timer, or 'fired' once it opened the picker.
  const hold = useRef<ReturnType<typeof setTimeout> | 'fired' | null>(null)
  const loc = useLocation()
  const S = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const isGuest = useStore((s) => s.isGuest())
  // With the connection banner switched off, a sync problem shows as a dot on Home, the tab
  // Settings lives under (#369, #330).
  const trouble = useConnectionTrouble()
  if (!user && !isGuest) return null
  const cur = loc.pathname.split('/')[1] || 'home'
  // A screen without a tab of its own lights the tab it is opened from (Muscles from both).
  const PARENT: Record<string, string> = {
    history: 'stats',
    'structural-balance': 'stats',
    tools: 'stats',
    'progress-photos': 'stats',
    measurements: 'stats',
    settings: 'home',
    muscles: 'library',
    trainer: 'home',
  }
  const parent = cur === 'muscles' && locationStateString(loc, 'from') === '/stats' ? 'stats' : PARENT[cur]
  const on = (k: string) => cur === k || parent === k

  // Root tabs are peers in browser history. The tab you are already
  // on takes you to the top of its page instead (lib/scroll-top.js).
  const switchTab = (path: string) => {
    if (loc.pathname !== path || loc.search) nav(path, { replace: true })
    else retapTab(path)
  }

  const running =
    !!S.active && cur !== 'workout' && !S.active.editingWorkoutId && !S.active.backfill && (S.active.start ?? 0) > 0
  const startWorkout = () => {
    // The press was held: the picker is open already, and this click is its release.
    if (hold.current === 'fired') {
      hold.current = null
      return
    }
    if (!S.active) {
      // Settings → Workout → Start button (#930): every tap asks which workout.
      if (S.startPick === 'ask' && onPick) {
        onPick()
        return
      }
      // A day trained separately (#908) starts its next session not done yet.
      if (dayApart(S, todayISO())) {
        const ids = nextSessionIds(S, todayISO())
        if (ids) {
          onStart(ids)
          return
        }
        // A weekday can hold several routines; start the combined session if any of them has
        // exercises, otherwise fall through to the picker.
      } else if (effectiveRoutines(S, todayISO()).some((r) => r.ex.length)) {
        onStart(effectiveRoutineIds(S, todayISO()))
        return
      }
    }
    nav('/workout')
  }
  // A long press on Start opens the picker (#930): today's plan on top, everything else below.
  // A tap still does what Start always did. Only with no workout running.
  const holdStart = () => {
    if (S.active || !onPick) return
    if (hold.current !== 'fired' && hold.current !== null) clearTimeout(hold.current)
    hold.current = setTimeout(() => {
      hold.current = 'fired'
      try {
        navigator.vibrate?.(10)
      } catch {
        /* no vibration here */
      }
      onPick()
    }, START_HOLD_MS)
  }
  const holdEnd = () => {
    if (hold.current !== 'fired') {
      if (hold.current !== null) clearTimeout(hold.current)
      hold.current = null
    }
  }

  return (
    <nav id="tabbar">
      <Tab
        active={on('home')}
        icon="house"
        label="Home"
        dot={trouble}
        onClick={() => switchTab('/home')}
        tour="tab-home"
      />
      <Tab active={on('plan')} icon="calendar" label="Plan" onClick={() => switchTab('/plan')} tour="tab-plan" />
      {/* On the workout screen itself there is nothing to resume, so the button reads as the
          tab it is and stays lit (#29); anywhere else it brings you back to the exercise you
          were on — the marker is kept in S.active.cur and never moves on its own (#21). The
          glyph is always play: start and resume are one concept, and an exercise is a dumbbell.
          A live session you stepped away from shows its running time instead of a word, the
          button still named Resume; a past workout being edited or logged after the fact has no
          clock to run. */}
      <button
        data-tour="start"
        className={'start' + (S.active ? ' rec' : '') + (S.active && cur === 'workout' ? ' on' : '')}
        onClick={startWorkout}
        onPointerDown={holdStart}
        onPointerUp={holdEnd}
        onPointerLeave={holdEnd}
        onPointerCancel={holdEnd}
        onContextMenu={(e) => {
          if (!S.active && onPick) e.preventDefault()
        }}
        aria-label={running ? 'Resume' : undefined}
      >
        <span className="cir">
          <Icon name="play" />
        </span>
        {running && S.active ? (
          <span className="tab-time">
            <Elapsed start={S.active.start ?? 0} pausedAt={S.active.pausedAt} />
          </span>
        ) : (
          <span>
            {S.active
              ? cur === 'workout'
                ? 'Workout'
                : S.active.editingWorkoutId
                  ? 'Edit workout'
                  : 'Resume'
              : 'Start'}
          </span>
        )}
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
  )
}
