import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  tszPreview: {
    background: "var(--surface)",
    borderRadius: "var(--r-card)",
    padding: "12px 16px",
    marginBottom: "14px",
    textAlign: "start",
    overflowWrap: "anywhere",
  },
  tszPT: {
    fontSize: "var(--fs-title3)",
    lineHeight: "var(--lh-title)",
    fontWeight: "600",
    letterSpacing: "var(--ls-title)",
  },
  tszPS: {
    fontSize: "var(--fs-subhead)",
    color: "var(--label-2)",
    marginTop: "2px",
    fontVariantNumeric: "tabular-nums",
  },
  tszPF: {
    fontSize: "var(--fs-footnote)",
    color: "var(--label-3)",
    marginTop: "6px",
  },
})
