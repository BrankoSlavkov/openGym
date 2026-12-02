/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { componentStyles, styles } from './Streak.styles.ts'
import { fmtDate } from '../lib/format.ts'
import { STREAK_BADGES, FREEZE_MAX } from '../lib/streak.ts'
import { freezeLine } from '../lib/streak-explain.ts'
import Icon from './Icon.solid.tsx'
import { StreakFlame, Freezes, FreezeGlyph, Medal } from './Streak.solid.tsx'
import { TIERS } from './streak-symbols.ts'
import { LevelBar } from './ProfileBadges.solid.tsx'
import type { StreakInfo } from '../../../api/coach/core/streak.ts'

type InfoProps = { info: StreakInfo }
const progressStyle = (value: number) => ({ '--p': String(Math.min(1, value)) })

/** "Best 12 · ❄❄": one line under the streak. */
export function StreakMeta(props: InfoProps) {
  return (
    <span class={'streak-meta ' + sx(null, styles.streakMeta).class}>
      <span>{`Best: ${props.info.best}`}</span>
      <Freezes n={props.info.freezes} max={props.info.max ?? FREEZE_MAX} />
    </span>
  )
}

/** The milestones as a row of medals, bronze to legend; the ones still to reach are outlined. */
function StreakBadges(props: InfoProps) {
  return (
    <div class={'streak-badges ' + sx(null, styles.streakBadges).class} role="list" aria-label="Streak badges">
      <For each={STREAK_BADGES}>
        {(b, i) => {
          const got = () => props.info.badges.includes(b)
          return (
            <div
              role="listitem"
              class={'streak-badge' + (got() ? ' got' : '')}
              data-tier={TIERS[i()]}
              aria-label={got() ? `${b} weeks: reached` : `${b} weeks: not yet`}
            >
              <span class={'streak-badge-art ' + sx(null, styles.streakBadgeArt).class} aria-hidden="true">
                <Medal tier={got() ? TIERS[i()] || 'gold' : 'locked'} />
                <Show when={!got()}>
                  <Icon name="lock" class="lk" />
                </Show>
              </span>
              <span class="n">{b}</span>
            </div>
          )
        }}
      </For>
    </div>
  )
}

/** Stats: the streak with its best, the freezes, the badges and how far the next one is. */
export function StreakCard(props: InfoProps & { onHelp?: () => void }) {
  const hint = () => freezeLine(props.info)
  const nextLine = () =>
    props.info.next ? `Next badge at ${props.info.next} weeks.` : 'Every badge collected. Legend.'
  return (
    <div class="card streak-card" data-streak-card>
      <div class="row between" style={{ 'align-items': 'flex-start' }}>
        <div>
          <h2 style={{ margin: '0px' }}>Week streak</h2>
          <div class={'streak-num ' + sx(null, componentStyles.streakNum).class}>
            <StreakFlame lit={props.info.current > 0} />
            <span>{props.info.current}</span>
          </div>
          {/* What the number counts, right under it (Discord 11-04: it read as workouts, or as a bug). */}
          <div class="muted small streak-what">Weeks in a row with at least one workout.</div>
        </div>
        <div class={'streak-side ' + sx(null, styles.streakSide).class}>
          <div class="muted small">{`Best: ${props.info.best}`}</div>
          <Freezes n={props.info.freezes} max={props.info.max ?? FREEZE_MAX} class="big" />
        </div>
      </div>
      <StreakBadges info={props.info} />
      <LevelBar info={props.info} />
      <Show when={props.info.next}>
        {(next) => (
          <div class={'streak-next ' + sx(null, styles.streakNext).class}>
            <div class="pbar-t small">
              <span>{nextLine()}</span>
              <span class="pbar-n">
                {props.info.current} / {next()}
              </span>
            </div>
            <div
              class="pbar"
              role="progressbar"
              aria-label={nextLine()}
              aria-valuemin={0}
              aria-valuemax={next()}
              aria-valuenow={Math.min(props.info.current, next())}
            >
              <i style={progressStyle(props.info.current / next())} />
            </div>
          </div>
        )}
      </Show>
      <div class="muted small streak-hint">
        {props.info.next ? '' : nextLine() + ' '}
        {hint()}
      </div>
      <FrozenWeeks frozen={props.info.frozen} />
      <ExcusedWeeks excused={props.info.excused} left={props.info.excuseLeft} />
      {/* The calendar with every week's mark and the how-to (components/StreakCalendar.jsx). */}
      <Show when={props.onHelp}>
        <button
          type="button"
          class={'streak-how ' + sx(null, componentStyles.streakHow).class}
          onClick={() => props.onHelp?.()}
          aria-haspopup="dialog"
        >
          <Icon name="calendar" />
          <span>How streaks work</span>
          <Icon name="chevronRight" class="chev" />
        </button>
      </Show>
    </div>
  )
}

/**
 * The weeks a freeze covered in the running streak, the newest three. Without it a streak that ran
 * through a gap you can see on the calendar looked like a counting error (Discord, dimarei: 11
 * weeks with a hole in September). The freeze week itself adds nothing to the count.
 */
function FrozenWeeks(props: { frozen: readonly string[] }) {
  const shown = () =>
    props.frozen
      .slice(-3)
      .map((wk) => fmtDate(wk, false, wk.slice(0, 4) !== String(new Date().getFullYear())))
      .join(', ')
  return (
    <Show when={props.frozen?.length}>
      <div class="muted small streak-frozen" data-streak-frozen>
        <FreezeGlyph />
        <span>
          {props.frozen.length === 1
            ? `A freeze covered the week of ${shown()}, so the streak kept going.`
            : `Freezes covered the weeks of ${shown()}, so the streak kept going.`}
        </span>
      </div>
    </Show>
  )
}

/**
 * The weeks a sick or travel note carried in the running streak (api/coach/core/streak.ts), the
 * newest three, with how many are left this year. Same idea as FrozenWeeks: a gap you can see on
 * the calendar is never a mystery.
 */
function ExcusedWeeks(props: { excused: readonly string[]; left?: number }) {
  const shown = () =>
    props.excused
      .slice(-3)
      .map((wk) => fmtDate(wk, false, wk.slice(0, 4) !== String(new Date().getFullYear())))
      .join(', ')
  return (
    <Show when={props.excused?.length}>
      <div class="muted small streak-excused" data-streak-excused>
        <span class="wk-exc" aria-hidden="true">
          <Icon name="cloud" />
        </span>
        <span>
          {props.excused.length === 1
            ? `A sick or travel note excused the week of ${shown()}.`
            : `Sick or travel notes excused the weeks of ${shown()}.`}{' '}
          {(props.left ?? 0) === 1 ? 'One left this year.' : `${props.left ?? 0} left this year.`}
        </span>
      </div>
    </Show>
  )
}
