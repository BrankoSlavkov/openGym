// The medal tiers, lowest first: the streak's five milestones take one each, a month's three
// challenges the first three.
export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'legend']

/** A medal on its ribbon, coloured by tier (index.css .medal-*), or `locked` for one still to earn.
    Decorative: the row it sits in says what it is. */
// The emoji a medal is with Settings → Icons on Emoji (components/Glyph.solid.tsx: the drawing hides and
// the emoji, drawn in the same box, shows). One still to earn stays drawn.
export const MEDAL_EMOJI: Record<string, string> = {
  bronze: '🥉',
  silver: '🥈',
  gold: '🥇',
  platinum: '🏅',
  legend: '🏆',
}
export const flameOuterPath =
  'M12 22c-4.1 0-7-2.8-7-6.7 0-2.9 1.5-5 3.2-6.6.2 1.5.9 2.6 2 3.1-.3-3.6 1.4-6.9 4.6-9.3-.1 2.9 1 4.7 2.5 6.4 1.6 1.8 2.9 3.6 2.9 6.3C20.2 19.2 17.1 22 12 22Z'
export const flameInnerPath =
  'M12.1 22c-2.1 0-3.6-1.4-3.6-3.3 0-1.8 1-3 2.2-4.1.1 1 .6 1.7 1.2 2-.1-1.8.6-3.3 1.9-4.4.1 1.6.8 2.5 1.5 3.4.6.8 1 1.6 1 2.8 0 2.2-1.7 3.6-4.2 3.6Z'
export const medalBackRibbonPath = 'M17 2.4h-3.7l-2.5 6.4 3.4 1.7Z'
export const medalRibbonPath = 'M7 2.4h3.7l2.5 6.4-3.4 1.7Z'
export const medalStarPath = 'm12 12.6.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.8-1.6.8.3-1.8-1.3-1.2 1.8-.3Z'
