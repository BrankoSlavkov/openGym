/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { componentStyles, styles } from './Streak.styles.ts'
import { sx } from '../solid/sx.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { useStore } from '../store/useStore.ts'
import { STREAK_BADGES, streakCelebration } from '../lib/streak.ts'
import { reducedMotion } from '../lib/swipe-row-core.ts'
import { vibrate } from '../lib/sound.ts'
import { StreakFlame, Medal } from './Streak.solid.tsx'
import { TIERS } from './streak-symbols.ts'
import type { AppState } from '../lib/domain-types.ts'
import type { StreakInfo } from '../../../api/coach/core/streak.ts'

/**
 * The party's burst: a dozen bits of confetti flying out of the icon, gone within a second
 * (index.css .burst). Decorative; the caller leaves it out with reduced motion.
 */
const BURST = 12
function Burst() {
  return (
    <span class="burst" aria-hidden="true">
      {Array.from({ length: BURST }, (_, i) => {
        const a = (i / BURST) * Math.PI * 2 + (i % 2 ? 0.22 : -0.12)
        const d = [30, 23, 17][i % 3] ?? 30
        const style: JSX.CSSProperties = {
          '--dx': Math.round(Math.cos(a) * d) + 'px',
          '--dy': Math.round(Math.sin(a) * d) + 'px',
          '--rot': ((i * 67) % 240) - 120 + 'deg',
          'animation-delay': (i % 4) * 30 + 'ms',
        }
        return <i style={style} />
      })}
    </span>
  )
}

// How long a party stays when nobody taps it away.
export const PARTY_MS = 7000

/**
 * A party banner, the streak's and the challenges': the icon popping in with its burst, one line,
 * tap anywhere on it to close. It sits in the card's flow and uses browser vibration where available.
 */
export function PartyBanner(props: {
  text: string
  icon: JSX.Element
  class?: string
  onClose: () => void
  children?: JSX.Element
}) {
  const still = reducedMotion()
  createEffect(
    () => props.text,
    () => {
      vibrate([14, 40, 22])
    },
  )
  // The live region wraps the button, so it is still announced as a button (a role on the button
  // itself would replace that).
  return (
    <div class="party-live" role="status">
      <button
        type="button"
        class={'streak-party' + (still ? ' still' : '') + (props.class ? ' ' + props.class : '')}
        onClick={() => props.onClose()}
        aria-label={props.text}
      >
        {props.children}
        <span class={'streak-party-icon ' + sx(null, componentStyles.streakPartyIcon).class} aria-hidden="true">
          <span class="streak-party-art">{props.icon}</span>
          <Show when={!still}>
            <span class="sparks">
              <Burst />
            </span>
          </Show>
        </span>
        <span class={'streak-party-text ' + sx(null, styles.streakPartyText).class}>{props.text}</span>
      </button>
    </div>
  )
}

/**
 * Home: a week done or a badge reached, said once (S.streakSeen remembers it, synced like any
 * setting, so the other device does not say it again). The tour's practice copy never celebrates.
 */
export function StreakParty(props: { S: AppState; info: StreakInfo; tally?: Parameters<typeof streakCelebration>[2] }) {
  const sandbox = useStore.select((s) => s.tourSandbox)
  const S = createProfileView(() => props.S, ['streakSeen'])
  const [party, setParty] = createSignal<Pick<
    NonNullable<ReturnType<typeof streakCelebration>>,
    'kind' | 'weeks'
  > | null>(null)
  const celebration = createMemo(() => (sandbox() ? null : streakCelebration(S(), props.info, props.tally)))

  createEffect(
    () => JSON.stringify(celebration()?.seen),
    () => {
      const c = celebration()
      if (!c) return
      // Remember it at once: it shows for this visit, and never again.
      useStore.getState().update((s) => {
        s.streakSeen = c.seen
      })
      setParty({ kind: c.kind, weeks: c.weeks })
    },
  )
  createEffect(party, (current) => {
    if (!current) return
    const tm = setTimeout(() => setParty(null), PARTY_MS)
    return () => clearTimeout(tm)
  })
  return (
    <Show when={party()}>
      {(p) => (
        <PartyBanner
          text={p().kind === 'badge' ? `${p().weeks} weeks in a row. New badge!` : 'Week done. The flame lives on.'}
          class={p().kind === 'badge' ? 'is-badge' : 'is-week'}
          onClose={() => setParty(null)}
          icon={
            p().kind === 'badge' ? <Medal tier={TIERS[STREAK_BADGES.indexOf(p().weeks)] || 'gold'} /> : <StreakFlame />
          }
        />
      )}
    </Show>
  )
}
