import { componentStyles } from './Streak.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Streak.styles.ts'
import { useEffect, useId, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useStore } from '../store/useStore.ts'
import { fmtDate } from '../lib/format.ts'
import { STREAK_BADGES, FREEZE_MAX, streakCelebration, streakInfo } from '../lib/streak.ts'
import { reducedMotion } from '../lib/use-swipe-row.ts'
import { vibrate } from '../lib/sound.ts'
import Icon from './Icon.tsx'
import { Button } from './ui.tsx'
import { iconChoice } from '../lib/streak-icons.ts'
import { freezeLine } from '../lib/streak-explain.ts'
import { levelOf, earnedBadges, pinnedBadges, pinnedIds, togglePin, PIN_MAX } from '../lib/levels.ts'
import { monthLabel } from '../lib/challenge-copy.ts'
import { useUI } from '../store/useUI.ts'
import type { AppState, StreakIcon } from '../lib/domain-types.ts'
import type { EarnedBadge, StreakBadgesInfo } from '../lib/levels.ts'
import type { StreakInfo } from '../../../api/coach/core/streak.ts'

type SymbolProps = { className?: string; style?: CSSProperties }
type InfoProps = { info: StreakInfo }
type ProgressStyle = CSSProperties & { '--p': number }
const progressStyle = (value: number): ProgressStyle => ({ '--p': Math.min(1, value) })

/* The week streak's extras (lib/streak.js): the best run and the freezes under the streak, the
   milestone badges on Stats, and Home's little party when a week is done or a badge is reached.
   The flame, the medals and the party banner live here too; Challenges.tsx reuses them. */

/**
 * The streak's flame: filled, a warm gradient with a light core, where the icon set's `flame` is a
 * thin outline (warm-ups keep that one). It flickers a few times when it appears, then rests
 * (index.css .flame.lit), and stays still with reduced motion. 1em square like an icon, so it sits
 * where the icon sat.
 * `lit` false (no streak yet) draws it in grey.
 */
export function StreakFlame({
  className = '',
  style,
  lit = true,
  plain = false,
}: SymbolProps & { lit?: boolean; plain?: boolean }) {
  const id = 'fl' + useId().replace(/[^a-zA-Z0-9]/g, '')
  // Settings → Icons → Streak flame (lib/streak-icons.js): your own icon or emoji, in the same
  // 1em box, tinted by index.css from its own colour. It wins over the openGym/Emoji switch.
  // `plain` is the default flame whatever was picked (the picker's own "default" cell).
  const own = iconChoice({ flameIcon: useStore((s) => s.S?.flameIcon) }, 'flame')
  if (own && !plain)
    return (
      <OwnSymbol
        own={own}
        cls={'flame flame-own' + (lit ? ' lit' : ' out') + (className ? ' ' + className : '')}
        style={style}
      />
    )
  return (
    <svg
      className={'flame' + (lit ? ' lit glyph-svg' : ' out') + (className ? ' ' + className : '')}
      style={style}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={id + 'o'} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" className="flame-s1" />
          <stop offset=".55" className="flame-s2" />
          <stop offset="1" className="flame-s3" />
        </linearGradient>
        <linearGradient id={id + 'i'} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" className="flame-s4" />
          <stop offset="1" className="flame-s5" />
        </linearGradient>
      </defs>
      <g className="flame-o">
        <path
          fill={`url(#${id}o)`}
          d="M12 22c-4.1 0-7-2.8-7-6.7 0-2.9 1.5-5 3.2-6.6.2 1.5.9 2.6 2 3.1-.3-3.6 1.4-6.9 4.6-9.3-.1 2.9 1 4.7 2.5 6.4 1.6 1.8 2.9 3.6 2.9 6.3C20.2 19.2 17.1 22 12 22Z"
        />
      </g>
      <g className="flame-i">
        <path
          fill={`url(#${id}i)`}
          d="M12.1 22c-2.1 0-3.6-1.4-3.6-3.3 0-1.8 1-3 2.2-4.1.1 1 .6 1.7 1.2 2-.1-1.8.6-3.3 1.9-4.4.1 1.6.8 2.5 1.5 3.4.6.8 1 1.6 1 2.8 0 2.2-1.7 3.6-4.2 3.6Z"
        />
      </g>
      {lit && svgEmoji('🔥')}
    </svg>
  )
}

// The medal tiers, lowest first: the streak's five milestones take one each, a month's three
// challenges the first three.
export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'legend']

/** A medal on its ribbon, coloured by tier (index.css .medal-*), or `locked` for one still to earn.
    Decorative: the row it sits in says what it is. */
// The emoji a medal is with Settings → Icons on Emoji (components/Glyph.tsx: the drawing hides and
// the emoji, drawn in the same box, shows). One still to earn stays drawn.
const MEDAL_EMOJI: Record<string, string> = { bronze: '🥉', silver: '🥈', gold: '🥇', platinum: '🏅', legend: '🏆' }
// The emoji inside an svg of ours, in its 24×24 box, shown only with emoji chosen (index.css).
const svgEmoji = (e: string) => (
  <text className="glyph-e" x="12" y="19.5" textAnchor="middle" fontSize="19">
    {e}
  </text>
)

export function Medal({ tier = 'gold', className = '' }: { tier?: string; className?: string }) {
  const emoji = MEDAL_EMOJI[tier]
  return (
    <svg
      className={'medal medal-' + tier + (emoji ? ' glyph-svg' : '') + (className ? ' ' + className : '')}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      focusable="false"
    >
      {/* Two straps crossing into a V: the right one is the left one mirrored, drawn first and a shade
        darker so it reads as the strap behind (it used to be a lopsided five-cornered patch). */}
      <path className="medal-rib medal-rib-back" d="M17 2.4h-3.7l-2.5 6.4 3.4 1.7Z" />
      <path className="medal-rib" d="M7 2.4h3.7l2.5 6.4-3.4 1.7Z" />
      <circle className="medal-disc" cx="12" cy="15.2" r="6.3" />
      <circle className="medal-ring" cx="12" cy="15.2" r="4.3" />
      <path className="medal-star" d="m12 12.6.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.3Z" />
      {emoji && svgEmoji(emoji)}
    </svg>
  )
}

/**
 * The party's burst: a dozen bits of confetti flying out of the icon, gone within a second
 * (index.css .burst). Decorative; the caller leaves it out with reduced motion.
 */
const BURST = 12
function Burst() {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: BURST }, (_, i) => {
        const a = (i / BURST) * Math.PI * 2 + (i % 2 ? 0.22 : -0.12)
        const d = [30, 23, 17][i % 3] ?? 30
        const style: CSSProperties & Record<'--dx' | '--dy' | '--rot', string> = {
          '--dx': Math.round(Math.cos(a) * d) + 'px',
          '--dy': Math.round(Math.sin(a) * d) + 'px',
          '--rot': ((i * 67) % 240) - 120 + 'deg',
          animationDelay: (i % 4) * 30 + 'ms',
        }
        return <i key={i} style={style} />
      })}
    </span>
  )
}

/** A chosen flame or freeze: an openGym icon in its own colour, or the emoji itself. */
function OwnSymbol({ own, cls, style }: { own: StreakIcon; cls: string; style?: CSSProperties }) {
  return (
    <span className={cls + ' own-' + own.k} style={style} aria-hidden="true">
      {own.k === 'icon' ? <Icon name={own.v} /> : <span className="own-e">{own.v}</span>}
    </span>
  )
}

/**
 * The freeze's symbol: the snowflake (or ❄️ with Icons on Emoji), or the one picked in Settings →
 * Icons → Streak freeze. `on` false is a freeze still to earn: always the plain outline, so an
 * empty slot reads the same whatever was picked.
 */
export function FreezeGlyph({ on = true, className = '' }) {
  const own = iconChoice({ freezeIcon: useStore((s) => s.S?.freezeIcon) }, 'freeze')
  if (on && own) return <OwnSymbol own={own} cls={'frz-g frz-own' + (className ? ' ' + className : '')} />
  return (
    <span className={'frz-g' + (on ? ' glyph' : '') + (className ? ' ' + className : '')} aria-hidden="true">
      <Icon name="snowflake" className={on ? 'on' : ''} />
      {on && <span className="glyph-e">❄️</span>}
    </span>
  )
}

/** Snowflakes for the freezes banked: filled chips are there, outlined ones still to earn. */
export function Freezes({ n, max = FREEZE_MAX, className = '' }: { n: number; max?: number; className?: string }) {
  // A rule without freezes (lib/streak-rule.js) has no chips to show.
  if (!max) return null
  const label = `Streak freezes: ${n} of ${max}`
  return (
    <span className={'streak-freezes ' + className} role="img" aria-label={label} title={label}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={'frz' + (i < n ? ' on' : '')}>
          <FreezeGlyph on={i < n} />
        </span>
      ))}
    </span>
  )
}

/** "Best 12 · ❄❄": one line under the streak. */
export function StreakMeta({ info }: InfoProps) {
  return (
    <span className={'streak-meta ' + stylex.props(styles.streakMeta).className}>
      <span>{`Best: ${info.best}`}</span>
      <Freezes n={info.freezes} max={info.max ?? FREEZE_MAX} />
    </span>
  )
}

/** The milestones as a row of medals, bronze to legend; the ones still to reach are outlined. */
function StreakBadges({ info }: InfoProps) {
  return (
    <div
      className={'streak-badges ' + stylex.props(styles.streakBadges).className}
      role="list"
      aria-label="Streak badges"
    >
      {STREAK_BADGES.map((b, i) => {
        const got = info.badges.includes(b)
        return (
          <div
            key={b}
            role="listitem"
            className={'streak-badge' + (got ? ' got' : '')}
            data-tier={TIERS[i]}
            aria-label={got ? `${b} weeks: reached` : `${b} weeks: not yet`}
          >
            <span className={'streak-badge-art ' + stylex.props(styles.streakBadgeArt).className} aria-hidden="true">
              <Medal tier={got ? TIERS[i] || 'gold' : 'locked'} />
              {!got && <Icon name="lock" className="lk" />}
            </span>
            <span className="n">{b}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Stats: the streak with its best, the freezes, the badges and how far the next one is. */
export function StreakCard({ info, onHelp }: InfoProps & { onHelp?: () => void }) {
  const hint = freezeLine(info)
  const nextLine = info.next ? `Next badge at ${info.next} weeks.` : 'Every badge collected. Legend.'
  return (
    <div className="card streak-card" data-streak-card>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ margin: 0 }}>Week streak</h2>
          <div className={'streak-num ' + stylex.props(componentStyles.streakNum).className}>
            <StreakFlame lit={info.current > 0} />
            <span>{info.current}</span>
          </div>
          {/* What the number counts, right under it (Discord 11-04: it read as workouts, or as a bug). */}
          <div className="muted small streak-what">Weeks in a row with at least one workout.</div>
        </div>
        <div className={'streak-side ' + stylex.props(styles.streakSide).className}>
          <div className="muted small">{`Best: ${info.best}`}</div>
          <Freezes n={info.freezes} max={info.max ?? FREEZE_MAX} className="big" />
        </div>
      </div>
      <StreakBadges info={info} />
      <LevelBar info={info} />
      {info.next ? (
        <div className={'streak-next ' + stylex.props(styles.streakNext).className}>
          <div className="pbar-t small">
            <span>{nextLine}</span>
            <span className="pbar-n">
              {info.current} / {info.next}
            </span>
          </div>
          <div
            className="pbar"
            role="progressbar"
            aria-label={nextLine}
            aria-valuemin={0}
            aria-valuemax={info.next}
            aria-valuenow={Math.min(info.current, info.next)}
          >
            <i style={progressStyle(info.current / info.next)} />
          </div>
        </div>
      ) : null}
      <div className="muted small streak-hint">
        {info.next ? '' : nextLine + ' '}
        {hint}
      </div>
      <FrozenWeeks frozen={info.frozen} />
      <ExcusedWeeks excused={info.excused} left={info.excuseLeft} />
      {/* The calendar with every week's mark and the how-to (components/StreakCalendar.jsx). */}
      {onHelp && (
        <button
          type="button"
          className={'streak-how ' + stylex.props(componentStyles.streakHow).className}
          onClick={onHelp}
          aria-haspopup="dialog"
        >
          <Icon name="calendar" />
          <span>How streaks work</span>
          <Icon name="chevronRight" className="chev" />
        </button>
      )}
    </div>
  )
}

/**
 * Your level (lib/levels.js): the number, the points into it and how many the next one needs, from
 * weeks trained, streak badges and finished challenges. Tap for where the points come from and to
 * pin badges to your profile.
 */
function LevelBar({ info }: InfoProps) {
  const S = useStore((s) => s.S)
  const lv = levelOf(S, info)
  if (!lv) return null
  const line = `${lv.need} points to level ${lv.n + 1}`
  return (
    <button
      type="button"
      className={'level-bar ' + stylex.props(componentStyles.levelBar).className}
      data-level={lv.n}
      onClick={() => profileBadgesSheet(info)}
      aria-haspopup="dialog"
      aria-label={`Level ${lv.n}` + '. ' + line}
    >
      <span className={'level-n ' + stylex.props(componentStyles.levelN).className} aria-hidden="true">
        <span className={'level-k ' + stylex.props(styles.levelK).className}>Level</span>
        <b>{lv.n}</b>
      </span>
      <span className={'level-m ' + stylex.props(styles.levelM).className}>
        <span className="pbar-t small">
          <span>{line}</span>
        </span>
        <span className="pbar" aria-hidden="true">
          <i style={progressStyle(lv.pct)} />
        </span>
      </span>
      <Icon name="chevronRight" className="chev" />
    </button>
  )
}

/** One earned badge as a medal with its name: a streak milestone or a challenge month. */
const badgeName = (b: EarnedBadge) =>
  b.kind === 'streak' ? `${b.weeks} week streak` : (b.gold ? 'Gold month' + ' · ' : '') + monthLabel(b.key ?? '')
function BadgeMedal({ b, className = '' }: { b: EarnedBadge; className?: string }) {
  return b.kind === 'month' && b.gold ? (
    <span className={'badge-crown ' + className} aria-hidden="true">
      <Icon name="crown" />
    </span>
  ) : (
    <Medal tier={b.tier} className={className} />
  )
}

/** The badges pinned to the profile, beside the picture (Settings, the Account page). */
export function PinnedBadges({ className = '' }) {
  const S = useStore((s) => s.S)
  const pins = pinnedIds(S)
  // Only the pins' own badges are worked out, and only when there are pins.
  const list = useMemo(
    () => (pins.length ? pinnedBadges(S, null, earnedBadges(S, streakInfo(S))) : []),
    [pins.join(), S.workouts, S.challenges, S.weekStart, S.streakRule, S.dayNotes, S.streakExcuse],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null
  return (
    <span
      className={'pinned-badges ' + className}
      role="img"
      aria-label={`Pinned badges: ${list.map(badgeName).join(', ')}`}
    >
      {list.map((b) => (
        <BadgeMedal key={b.id} b={b} />
      ))}
    </span>
  )
}

/** Where the points come from, and up to three badges to pin to your profile. */
function ProfileBadgesSheet({ info, close }: { info?: StreakBadgesInfo | null; close: () => void }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const lv = levelOf(S, info)
  const earned = earnedBadges(S, info)
  const pins = pinnedIds(S)
  const flip = (id: string) =>
    update((s) => {
      s.profileBadges = togglePin(s, id)
      if (!s.profileBadges.length) delete s.profileBadges
    })
  return (
    <div className="badges-sheet">
      <h3>{lv ? `Level ${lv.n}` : 'Your badges'}</h3>
      {lv && (
        <div className="lv-parts small muted" data-level-parts>
          <span>{lv.parts.weeks === 1 ? `${lv.parts.weeks} week trained` : `${lv.parts.weeks} weeks trained`}</span>
          <span>{lv.parts.badges === 1 ? `${lv.parts.badges} streak badge` : `${lv.parts.badges} streak badges`}</span>
          <span>
            {lv.parts.challenges === 1
              ? `${lv.parts.challenges} challenge done`
              : `${lv.parts.challenges} challenges done`}
          </span>
        </div>
      )}
      <h4 className="sec" style={{ marginTop: 16 }}>
        Pin to your profile
      </h4>
      <div className="muted small" style={{ marginBottom: 10 }}>
        {`Pick up to ${PIN_MAX}. They sit next to your picture.`}
      </div>
      {earned.length ? (
        <div
          className={'badge-pick ' + stylex.props(styles.badgePick).className}
          role="group"
          aria-label="Pin to your profile"
        >
          {earned.map((b) => {
            const on = pins.includes(b.id)
            return (
              <button
                key={b.id}
                type="button"
                className={'badge-opt' + (on ? ' on' : '')}
                aria-pressed={on}
                onClick={() => flip(b.id)}
              >
                <span className={'badge-opt-art ' + stylex.props(styles.badgeOptArt).className}>
                  <BadgeMedal b={b} />
                </span>
                <span className={'badge-opt-t ' + stylex.props(styles.badgeOptT).className}>{badgeName(b)}</span>
                {on && <Icon name="pin" className={'badge-opt-pin ' + stylex.props(styles.badgeOptPin).className} />}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="muted small">No badges yet. Four weeks in a row gets you the first one.</div>
      )}
      <div style={{ height: 14 }} />
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </div>
  )
}
export const profileBadgesSheet = (info?: StreakBadgesInfo | null) =>
  useUI.getState().openSheet((close) => <ProfileBadgesSheet info={info} close={close} />)

/**
 * The weeks a freeze covered in the running streak, the newest three. Without it a streak that ran
 * through a gap you can see on the calendar looked like a counting error (Discord, dimarei: 11
 * weeks with a hole in September). The freeze week itself adds nothing to the count.
 */
function FrozenWeeks({ frozen }: { frozen: readonly string[] }) {
  if (!Array.isArray(frozen) || !frozen.length) return null
  const shown = frozen
    .slice(-3)
    .map((wk) => fmtDate(wk, false, wk.slice(0, 4) !== String(new Date().getFullYear())))
    .join(', ')
  return (
    <div className="muted small streak-frozen" data-streak-frozen>
      <FreezeGlyph />
      <span>
        {frozen.length === 1
          ? `A freeze covered the week of ${shown}, so the streak kept going.`
          : `Freezes covered the weeks of ${shown}, so the streak kept going.`}
      </span>
    </div>
  )
}

/**
 * The weeks a sick or travel note carried in the running streak (api/coach/core/streak.ts), the
 * newest three, with how many are left this year. Same idea as FrozenWeeks: a gap you can see on
 * the calendar is never a mystery.
 */
function ExcusedWeeks({ excused, left }: { excused: readonly string[]; left?: number }) {
  if (!Array.isArray(excused) || !excused.length) return null
  const shown = excused
    .slice(-3)
    .map((wk) => fmtDate(wk, false, wk.slice(0, 4) !== String(new Date().getFullYear())))
    .join(', ')
  return (
    <div className="muted small streak-excused" data-streak-excused>
      <span className="wk-exc" aria-hidden="true">
        <Icon name="cloud" />
      </span>
      <span>
        {excused.length === 1
          ? `A sick or travel note excused the week of ${shown}.`
          : `Sick or travel notes excused the weeks of ${shown}.`}{' '}
        {(left ?? 0) === 1 ? 'One left this year.' : `${left ?? 0} left this year.`}
      </span>
    </div>
  )
}

// How long a party stays when nobody taps it away.
export const PARTY_MS = 7000

/**
 * A party banner, the streak's and the challenges': the icon popping in with its burst, one line,
 * tap anywhere on it to close. It sits in the card's flow and uses browser vibration where available.
 */
export function PartyBanner({
  text,
  icon,
  className = '',
  onClose,
  children,
}: {
  text: string
  icon: ReactNode
  className?: string
  onClose: () => void
  children?: ReactNode
}) {
  const still = reducedMotion()
  useEffect(() => {
    vibrate([14, 40, 22])
  }, [text])
  // The live region wraps the button, so it is still announced as a button (a role on the button
  // itself would replace that).
  return (
    <div className="party-live" role="status">
      <button
        type="button"
        className={'streak-party' + (still ? ' still' : '') + (className ? ' ' + className : '')}
        onClick={onClose}
        aria-label={text}
      >
        {children}
        <span
          className={'streak-party-icon ' + stylex.props(componentStyles.streakPartyIcon).className}
          aria-hidden="true"
        >
          <span className="streak-party-art">{icon}</span>
          {!still && (
            <span className="sparks">
              <Burst />
            </span>
          )}
        </span>
        <span className={'streak-party-text ' + stylex.props(styles.streakPartyText).className}>{text}</span>
      </button>
    </div>
  )
}

/**
 * Home: a week done or a badge reached, said once (S.streakSeen remembers it, synced like any
 * setting, so the other device does not say it again). The tour's practice copy never celebrates.
 */
export function StreakParty({
  S,
  info,
  tally,
}: InfoProps & { S: AppState; tally?: Parameters<typeof streakCelebration>[2] }) {
  const sandbox = useStore((s) => s.tourSandbox)
  const [party, setParty] = useState<Pick<NonNullable<ReturnType<typeof streakCelebration>>, 'kind' | 'weeks'> | null>(
    null,
  )
  const c = sandbox ? null : streakCelebration(S, info, tally)
  const seenKey = c ? JSON.stringify(c.seen) : null
  useEffect(() => {
    if (!c) return
    // Remember it at once: it shows for this visit, and never again.
    useStore.getState().update((s) => {
      s.streakSeen = c.seen
    })
    setParty({ kind: c.kind, weeks: c.weeks })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenKey])
  useEffect(() => {
    if (!party) return
    const tm = setTimeout(() => setParty(null), PARTY_MS)
    return () => clearTimeout(tm)
  }, [party])
  if (!party) return null
  const text = party.kind === 'badge' ? `${party.weeks} weeks in a row. New badge!` : 'Week done. The flame lives on.'
  const tier = TIERS[STREAK_BADGES.indexOf(party.weeks)] || 'gold'
  return (
    <PartyBanner
      text={text}
      className={party.kind === 'badge' ? 'is-badge' : 'is-week'}
      onClose={() => setParty(null)}
      icon={party.kind === 'badge' ? <Medal tier={tier} /> : <StreakFlame />}
    ></PartyBanner>
  )
}
