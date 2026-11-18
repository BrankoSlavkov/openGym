import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  recapTiles: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
    margin: "12px 0",
  },
  recapTile: {
    padding: "12px",
    borderRadius: "var(--r-card)",
    background: "var(--surface-2)",
    minWidth: "0",
  },
  recapV: {
    fontSize: "1.5rem",
    fontWeight: "700",
    letterSpacing: "-.02em",
    lineHeight: "1.2",
    fontVariantNumeric: "tabular-nums",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
})
