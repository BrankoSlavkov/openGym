/** @jsxImportSource @solidjs/web */
// Home's streak card (migration-plan.md, C1). The streak opens its calendar from its text (CardHead
// open); the weekly-sets line and the party banner are buttons of their own beside it, not inside a
// card that is a button. With Motivation off there is no streak card, but the weekly-sets line it
// carried keeps a card of its own.
import { createMemo, Show } from 'solid-js'
import { styles } from '../Home.styles.ts'
import { sx } from '../../solid/sx.ts'
import { useStore } from '../../store/useStore.ts'
import { todayISO } from '../../lib/format.ts'
import { streakInfo } from '../../lib/streak.ts'
import { weekTally } from '../../lib/queue.ts'
import { isOn } from '../../lib/modules.ts'
import { nav } from '../../lib/nav.ts'
import { createDepsMemo } from '../../solid/create-deps-memo.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import CardHead from '../../components/CardHead.solid.tsx'
import { WeeklySetsHomeLine } from '../../components/WeeklySets.solid.tsx'
import { StreakFlame, StreakMeta, StreakParty } from '../../shell/react-parts.ts'
import { calendarSheet } from '../../components/sheets/solid-sheets-lazy.ts'

// Straight to Stats → Lifts, where the card is, not to the top of Overview (P5 deep link).
const openLifts = () => nav('/stats?section=lifts')

export default function StreakCard() {
  const S = useStore.select((s) => s.S)
  const motivation = createMemo(() => isOn(S(), 'motivation'))
  const muscleSets = createMemo(() => S().homeMuscleSets === true)
  // The streak with its best run and freezes (lib/streak.js), read back from the workouts.
  const streak = createDepsMemo(
    () => {
      const s = S()
      return [
        s.workouts,
        s.weekStart,
        s.streakRule,
        // A sick, travel or injury note can excuse a missed week, up to a yearly cap.
        s.dayNotes,
        s.streakExcuse,
        s.recoverySessions,
        s.recoveryStreak,
        s.activities,
        s.activityStreak,
        todayISO(),
      ]
    },
    () => streakInfo(S(), todayISO()),
  )
  // This calendar week's workouts over the weekdays with a plan, or, in a coach week, the queue's
  // sessions and your own days together (lib/queue.js weekTally).
  const tally = createMemo(() => weekTally(S(), todayISO()))
  const total = () => S().workouts.length
  return (
    <Show
      when={motivation()}
      fallback={
        <Show when={muscleSets()}>
          <div class="card wsets-solo">
            <WeeklySetsHomeLine S={S()} onOpen={openLifts} />
          </div>
        </Show>
      }
    >
      <div class="card tap-host streak-card">
        <CardHead
          class="streak-head"
          glyph={
            <span {...sx('streak-flame-wrap', styles.streakFlameWrap)}>
              <ReactIsland component={StreakFlame} props={{ lit: streak().current > 0 }} />
            </span>
          }
          title={`${streak().current} week streak`}
          open={{ onClick: () => calendarSheet(), haspopup: 'dialog' }}
          sub={
            <>
              {tally().done}
              {tally().planned ? ' / ' + tally().planned : ''} this week ·{' '}
              {total() === 1 ? `${total()} workout total` : `${total()} workouts total`}
            </>
          }
          action={<Icon name="calendar" class="chev" style={{ 'font-size': 'var(--fs-title3)' }} />}
        />
        <Show when={streak().best > 0 || streak().freezes > 0}>
          <div class="muted small card-head-indent streak-meta-line">
            <ReactIsland component={StreakMeta} props={{ info: streak() }} />
          </div>
        </Show>
        <ReactIsland component={StreakParty} props={{ S: S(), info: streak(), tally: tally() }} />
        {/* Settings → Look & Home → Weekly sets on Home (lib/muscle-targets.js): the muscle with the
          most room this week, one tap from the Stats card. */}
        <Show when={muscleSets()}>
          <WeeklySetsHomeLine S={S()} onOpen={openLifts} />
        </Show>
      </div>
    </Show>
  )
}
