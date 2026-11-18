import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  jnViewText: {
    fontSize: "var(--fs-body)",
    lineHeight: "1.5",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    userSelect: "text",
    WebkitUserSelect: "text",
    background: "var(--surface)",
    borderRadius: "12px",
    padding: "12px 14px",
  },
  jnText: {
    fontSize: "var(--fs-subhead)",
    lineHeight: "var(--lh-small)",
    color: "var(--label)",
    margin: "2px 0 3px",
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    display: "-webkit-box",
    WebkitLineClamp: "3",
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  jnMedia: {
    color: "var(--label-3)",
    fontSize: "var(--fs-footnote)",
    flex: "none",
    marginTop: "4px",
  },
})
