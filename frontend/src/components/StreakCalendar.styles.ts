import * as stylex from '@stylexjs/stylex'

const enter = stylex.keyframes({
  from: { opacity: 0, transform: 'translateY(-4px)' },
  to: { opacity: 1, transform: 'none' },
})

export const styles = stylex.create({
  wkNoteG: {
    flex: "none",
    display: "inline-grid",
    placeItems: "center",
    width: "1.2em",
    marginTop: "1px",
    fontSize: "var(--fs-subhead)",
  },
  wkNoteA: {
    display: "block",
    marginTop: "6px",
    padding: "0",
    border: "0",
    background: "none",
    color: "var(--acc-ink)",
    font: "inherit",
    fontWeight: "500",
    cursor: "pointer",
    minHeight: "24px",
  },
  wkNoteR: {
    color: "var(--label-2)",
  },
  streakHowtoT: {
    fontWeight: "600",
    fontSize: "var(--fs-subhead)",
    marginBottom: "6px",
  },
  streakSum: {
    marginBottom: "14px",
  },
  streakSumTop: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  streakSumFlame: {
    display: "inline-grid",
    placeItems: "center",
    width: "40px",
    height: "40px",
    borderRadius: "50%",
    background: "var(--flame-soft)",
    fontSize: "1.5rem",
    flex: "none",
  },
  streakSumN: {
    fontSize: "var(--fs-title3)",
    fontWeight: "700",
    letterSpacing: "var(--ls-title)",
    lineHeight: "var(--lh-title)",
    fontVariantNumeric: "tabular-nums",
  },
})

export const componentStyles = stylex.create({
  streakHowto: {
    marginTop: "12px",
    padding: "12px 14px 14px",
    borderRadius: "var(--r-lg)",
    background: "var(--surface)",
    animationName: { default: enter, "@media (prefers-reduced-motion: reduce)": "none" },
    animationDuration: "var(--med)",
    animationTimingFunction: "var(--ease)",
    animationFillMode: "both",
  },
})
