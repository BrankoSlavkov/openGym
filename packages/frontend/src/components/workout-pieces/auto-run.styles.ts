// The Auto button's look, for the React (AutoRunButton.tsx) and Solid (AutoRunButton.solid.tsx) rows.
import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  // The plan line inside drops its own 4px (Workout.tsx reads --planline-mb).
  plan: { minWidth: 0, flex: 1, '--planline-mb': '0px' },
  btn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    flex: 'none',
    minHeight: 30,
    padding: '4px 12px',
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'transparent',
    backgroundColor: 'var(--acc-soft)',
    color: 'var(--acc-ink)',
    font: 'inherit',
    fontSize: 'var(--fs-footnote)',
    fontWeight: 600,
    cursor: 'pointer',
    opacity: { default: null, ':active': 0.8 },
  },
  on: { backgroundColor: 'var(--acc)', color: 'var(--on-acc)' },
})
