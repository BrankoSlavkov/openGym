import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  trInboxL: {
    margin: "10px 0 0 40px",
    padding: "0",
    listStyle: "none",
    fontSize: "var(--fs-subhead)",
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },
  trQuote: {
    margin: "8px 0 0 40px",
    padding: "8px 12px",
    borderInlineStart: "3px solid var(--acc)",
    background: "var(--surface)",
    borderRadius: "0 10px 10px 0",
    fontSize: "var(--fs-subhead)",
    lineHeight: "var(--lh-small)",
    overflowWrap: "anywhere",
  },
  trInboxP: {
    margin: "8px 0 0 40px",
    fontSize: "var(--fs-subhead)",
    color: "var(--label-2)",
    lineHeight: "var(--lh-small)",
  },
})

export const componentStyles = stylex.create({
  trInboxList: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    padding: "10px",
  },
})
