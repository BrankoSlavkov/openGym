import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  ladderSteps: {
    listStyle: "none",
    margin: "12px 0 0",
    padding: "0",
    display: "grid",
    gap: "2px",
    position: "relative",
  },
  ladderTag: {
    flex: "none",
    fontSize: "var(--fs-caption)",
    fontWeight: "600",
    color: "var(--acc-ink)",
  },
  ladderNum: {
    flex: "none",
    width: "22px",
    textAlign: "center",
    color: "var(--label-2)",
    fontVariantNumeric: "tabular-nums",
  },
})
