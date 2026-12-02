// "Ask the Coach" mid-workout (was in coach.css); the card and bubble are ../coach.styles.ts.
import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  sheet: { padding: '4px 16px 16px' },
  eyebrow: { display: 'flex', alignItems: 'center', gap: 6 },
  reasons: { display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  reason: { display: 'inline-flex', alignItems: 'center', gap: 6, textTransform: 'none' },
  text: { width: '100%', marginBottom: 8 },
  wait: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, padding: '8px 0' },
  ended: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 },
})
