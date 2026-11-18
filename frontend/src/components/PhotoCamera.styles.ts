import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  pcGhost: {
    position: "absolute",
    objectFit: "cover",
    pointerEvents: "none",
    WebkitUserSelect: "none",
    userSelect: "none",
    transition: "opacity var(--fast) linear",
  },
  pcStage: {
    position: "relative",
    flex: "1",
    minHeight: "0",
    overflow: "hidden",
    background: "#000",
  },
  pcWait: {
    position: "absolute",
    inset: "0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "rgba(255,255,255,.7)",
    fontSize: "var(--fs-footnote)",
  },
  pcDark: {
    color: "#fff",
    background: "rgba(255,255,255,.12)",
  },
  pcRow: {
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
  },
})

export const componentStyles = stylex.create({
  pcMsg: {
    position: "absolute",
    inset: "0",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "14px",
    padding: "24px",
    textAlign: "center",
  },
  pcOpacity: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "rgba(255,255,255,.8)",
  },
})
