import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  ppHandle: {
    position: { default: "absolute", "::before": "absolute" },
    insetBlock: { default: "0", "::before": "0" },
    transform: "translateX(-50%)",
    width: { default: "0", "::before": "2px" },
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
    content: { default: null, "::before": "''" },
    background: { default: null, "::before": "#fff" },
    boxShadow: { default: null, "::before": "0 0 0 1px rgba(0,0,0,.3)" },
  },
  ppGrip: {
    flex: "none",
    width: "36px",
    height: "36px",
    borderRadius: "99px",
    background: "#fff",
    boxShadow: "0 1px 6px rgba(0,0,0,.4)",
  },
  mviewerActs: {
    display: "flex",
    gap: "4px",
  },
  pcmpStage: {
    flex: "1",
    minHeight: "0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px",
    overflow: "hidden",
  },
  pcmpRows: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    alignItems: "center",
  },
  pcmpRow: {
    display: "flex",
    justifyContent: "center",
  },
})

export const componentStyles = stylex.create({
  pcmpCell: {
    position: "relative",
    borderRadius: "12px",
    overflow: "hidden",
    background: "#1c1c1e",
    touchAction: "none",
    cursor: { default: "grab", ":active": "grabbing" },
  },
  pcmpFoot: {
    flex: "none",
    padding: "8px 16px 12px",
    display: "flex",
    justifyContent: "center",
  },
})
