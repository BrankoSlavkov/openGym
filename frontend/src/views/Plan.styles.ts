import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  planEmpty: {
    padding: "28px 20px",
  },
  planMinus: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    flex: "none",
    display: "grid",
    placeItems: "center",
    background: "var(--red)",
    color: "#fff",
    fontSize: ".875rem",
    "--icon-stroke": "2.6",
    position: { default: "relative", "::before": "absolute" },
    content: { default: null, "::before": "''" },
    inset: { default: null, "::before": "-10px" },
  },
  planHandle: {
    flex: "none",
    alignSelf: "stretch",
    display: "flex",
    alignItems: "center",
    padding: "0 6px",
    margin: "-10px -6px -10px 0",
    color: { default: "var(--label-3)", ":active": "var(--label-2)" },
    fontSize: "1.125rem",
    cursor: { default: "grab", ":active": "grabbing" },
    touchAction: "none",
    userSelect: "none",
    WebkitUserSelect: "none",
  },
  planLink: {
    marginTop: "24px",
  },
})

export const componentStyles = stylex.create({
  progStrip: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    margin: "0 0 12px",
    padding: "10px 12px",
    borderRadius: "12px",
    background: "var(--surface)",
    color: "var(--label)",
    textAlign: "start",
    fontSize: "var(--fs-subhead)",
  },
})
