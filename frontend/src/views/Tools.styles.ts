import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  toolsResult: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    padding: "6px 0 2px",
  },
  toolsBig: {
    fontSize: "var(--fs-title2)",
    fontWeight: "600",
    letterSpacing: "-.02em",
    fontVariantNumeric: "tabular-nums",
  },
  toolsSub: {
    margin: "14px 0 6px",
    fontSize: "var(--fs-subhead)",
    fontWeight: "600",
  },
})

export const componentStyles = stylex.create({
  toolsH: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    margin: "0 0 10px",
    fontSize: "var(--fs-body)",
    fontWeight: "600",
    letterSpacing: "-.01em",
  },
  toolsTime: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    flex: "1",
    minWidth: "0",
  },
})
