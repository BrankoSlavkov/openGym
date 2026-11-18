import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  trNotice: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    margin: "-6px 0 14px",
    padding: "11px 14px",
    border: "0",
    borderRadius: "var(--r-card)",
    background: "var(--surface)",
    color: "inherit",
    font: "inherit",
    textAlign: "start",
    cursor: "pointer",
    transition: "transform var(--fast) var(--ease)",
    transform: { default: null, ":active": "scale(var(--press-scale-card))" },
  },
  trNoticeT: {
    flex: "1",
    minWidth: "0",
    fontSize: "var(--fs-callout)",
    fontWeight: "500",
    lineHeight: "var(--lh-small)",
  },
})
