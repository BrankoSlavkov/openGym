import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  wsetsEditN: {
    flex: "1 1 5.5em",
    minWidth: "0",
    fontWeight: "500",
    overflowWrap: "break-word",
  },
})

export const componentStyles = stylex.create({
  wsetsEditR: {
    flex: "none",
    display: "flex",
    alignItems: "center",
    gap: "6px",
    marginInlineStart: "auto",
  },
})
