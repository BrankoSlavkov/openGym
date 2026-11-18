import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  trCode: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    padding: "6px 0 16px",
  },
  trCodeV: {
    font: "600 var(--fs-title3)/1.2 ui-monospace,SFMono-Regular,Menlo,monospace",
    letterSpacing: ".06em",
    WebkitUserSelect: "all",
    userSelect: "all",
  },
  trSetL: {
    flex: "1",
    minWidth: "0",
    fontSize: "var(--fs-subhead)",
    overflowWrap: "anywhere",
  },
  trPick: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    marginTop: "8px",
  },
})

export const componentStyles = stylex.create({
  trWeigh: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    margin: "6px 0 16px",
    fontSize: "var(--fs-title2)",
  },
  trPickI: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    minHeight: "36px",
    padding: "6px 12px",
    border: "0",
    borderRadius: "99px",
    background: "var(--surface-2)",
    color: "var(--label)",
    font: "inherit",
    fontSize: "var(--fs-subhead)",
    cursor: "pointer",
    maxWidth: "100%",
    overflowWrap: "anywhere",
    textAlign: "start",
    transition: "transform 160ms var(--ease)",
    transform: { default: null, ":active": "scale(var(--press-scale))" },
  },
})
