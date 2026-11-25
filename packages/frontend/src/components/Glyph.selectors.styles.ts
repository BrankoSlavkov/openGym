import * as stylex from '@stylexjs/stylex'

export const selectorStyles = stylex.create({
  emoji: { display: 'none', fontStyle: 'normal' },
  showEmoji: { display: 'inline' },
  hideIcon: { display: 'none' },
})

export const selectors = [
  [44, ['.glyph-e', selectorStyles.emoji]],
  [45, [':root[data-icons="emoji"] .glyph-e', selectorStyles.showEmoji]],
  [46, [':root[data-icons="emoji"] .glyph > svg', selectorStyles.hideIcon]],
  // Streak flames and medals carry the emoji inside the SVG.
  [47, [':root[data-icons="emoji"] .glyph-svg > :not(.glyph-e)', selectorStyles.hideIcon]],
]
