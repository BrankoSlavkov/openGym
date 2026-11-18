import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  ccM: {
    flex: "1",
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  ccT: {
    fontWeight: "600",
    fontVariantNumeric: "tabular-nums",
  },
  ccS: {
    fontSize: "var(--fs-footnote)",
    color: "var(--label-2,var(--label-dim))",
  },
  cr: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    margin: "0 0 12px",
    textAlign: "start",
  },
  crI: {
    padding: "12px 14px",
    borderRadius: "var(--r-card)",
    background: "var(--surface)",
  },
  crH: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "var(--fs-footnote)",
    fontWeight: "600",
    color: "var(--acc-ink)",
  },
  crV: {
    fontSize: "var(--fs-title3,1.25rem)",
    fontWeight: "700",
    fontVariantNumeric: "tabular-nums",
    marginTop: "2px",
  },
})
