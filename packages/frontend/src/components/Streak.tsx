import { useId, useMemo } from 'react'
import type { CSSProperties } from 'react'
import { useStore } from '../store/useStore.ts'
import { FREEZE_MAX } from '../lib/streak.ts'
import { iconChoice } from '../lib/streak-icons.ts'
import type { EarnedBadge } from '../lib/levels.ts'
import type { StreakIcon } from '../lib/domain-types.ts'
import { badgeName, profilePinnedBadges } from './streak-badges.ts'
import Icon from './Icon.tsx'
export { profileBadgesSheet } from './sheets/solid-sheets-lazy.ts'

import {
  MEDAL_EMOJI,
  flameOuterPath,
  flameInnerPath,
  medalBackRibbonPath,
  medalRibbonPath,
  medalStarPath,
} from './streak-symbols.ts'

type SymbolProps = { className?: string; style?: CSSProperties }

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
        <path fill={`url(#${id}o)`} d={flameOuterPath} />
      </g>
      <g className="flame-i">
        <path fill={`url(#${id}i)`} d={flameInnerPath} />
      </g>
      {lit && svgEmoji('🔥')}
    </svg>
  )
}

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
      <path className="medal-rib medal-rib-back" d={medalBackRibbonPath} />
      <path className="medal-rib" d={medalRibbonPath} />
      <circle className="medal-disc" cx="12" cy="15.2" r="6.3" />
      <circle className="medal-ring" cx="12" cy="15.2" r="4.3" />
      <path className="medal-star" d={medalStarPath} />
      {emoji && svgEmoji(emoji)}
    </svg>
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

/** One earned badge as a medal with its name: a streak milestone or a challenge month. */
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
  const list = useMemo(
    () => profilePinnedBadges(S),
    [S.profileBadges, S.workouts, S.challenges, S.weekStart, S.streakRule, S.dayNotes, S.streakExcuse],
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
