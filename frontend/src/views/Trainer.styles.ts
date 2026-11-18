import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  trRowM: {
    flex: "1",
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  trRowT: {
    fontSize: "var(--fs-body)",
    fontWeight: "600",
    letterSpacing: "var(--ls-body)",
    lineHeight: "var(--lh-title)",
    display: "flex",
    gap: "8px",
    alignItems: "baseline",
    minWidth: "0",
    overflowWrap: "anywhere",
  },
  trRowS: {
    fontSize: "var(--fs-footnote)",
    lineHeight: "var(--lh-small)",
    color: "var(--label-2)",
  },
  trRows: {
    display: { default: "flex", ":empty": "none" },
    flexDirection: "column",
    background: "var(--surface)",
    borderRadius: "var(--r-card)",
    overflow: "hidden",
  },
  trSwitch: {
    margin: "4px 0 14px",
  },
})

export const componentStyles = stylex.create({
  trDots: {
    flex: "none",
    display: "inline-flex",
    gap: "4px",
    alignItems: "center",
  },
  trControls: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    margin: "10px 0 14px",
  },
  trHello: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: "12px",
    padding: "28px 18px 32px",
    background: "var(--surface)",
    borderRadius: "var(--r-card)",
  },
  trAdd: {
    display: "flex",
    gap: "8px",
    padding: "10px 12px",
  },
  trPlaceholder: {
    display: "grid",
    placeItems: "center",
    gap: "10px",
    textAlign: "center",
    padding: "90px 30px",
    color: "var(--label-3)",
  },
})
