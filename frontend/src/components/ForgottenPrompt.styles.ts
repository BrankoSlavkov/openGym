import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  fgtI: {
    display: "grid",
    placeItems: "center",
    width: "52px",
    height: "52px",
    margin: "0 auto 10px",
    borderRadius: "99px",
    background: "var(--acc-soft)",
    color: "var(--acc-ink)",
    fontSize: "var(--fs-title2)",
  },
})

export const componentStyles = stylex.create({
  fgt: {
    textAlign: "center",
    padding: "6px 2px 2px",
  },
  fgtB: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
})
