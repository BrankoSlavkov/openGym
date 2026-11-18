import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  glBtnSub: {
    fontSize: ".625rem",
    opacity: ".8",
  },
  glSteps: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    minWidth: "0",
  },
  glStepX: {
    color: "var(--gl-ink-2)",
    fontWeight: "600",
    marginInlineEnd: "2px",
  },
  glHeart: {
    color: "#ff375f",
    fontSize: ".75rem",
  },
  glKicker: {
    fontSize: ".6875rem",
    fontWeight: "600",
    lineHeight: "1.2",
    color: "var(--gl-ink-2)",
  },
  glHead: {
    display: "flex",
    flexDirection: "column",
    minWidth: "0",
    flex: "1",
  },
  glFoot: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginTop: "auto",
    minWidth: "0",
  },
  glFill: {
    flex: "1",
  },
  glIslandWrap: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
    "--gl-ink": "#fff",
    "--gl-ink-2": "rgba(235,235,245,.62)",
    "--gl-btn": "rgba(255,255,255,.14)",
  },
  glCam: {
    width: "86px",
    height: "24px",
    borderRadius: "99px",
    background: "#111",
    flex: "none",
  },
  glIslRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
  },
  glAndroid: {
    padding: "14px 16px 12px",
    borderRadius: "24px",
    background: "var(--surface)",
    color: "var(--label)",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    fontFamily: "Roboto,system-ui,sans-serif",
    "--gl-btn": "var(--surface-2)",
  },
  glAndClock: {
    marginInlineStart: "auto",
    fontVariantNumeric: "tabular-nums",
    color: "var(--acc-ink)",
    fontWeight: "600",
  },
  glAndBody: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
  },
  glAndM: {
    flex: "1",
    minWidth: "0",
  },
  glAndTitle: {
    fontSize: ".9375rem",
    fontWeight: "600",
    lineHeight: "1.3",
  },
  glAndText: {
    fontSize: ".875rem",
    color: "var(--label-2)",
    lineHeight: "1.35",
    overflowWrap: "anywhere",
  },
  glStripEmpty: {
    margin: "0",
    color: "var(--label-2)",
    fontSize: "var(--fs-footnote)",
  },
  glStripNext: {
    display: "flex",
    flexDirection: "column",
    minWidth: "0",
  },
  glStripName: {
    fontSize: "var(--fs-subhead)",
    fontWeight: "600",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
})

export const componentStyles = stylex.create({
  glBigline: {
    display: "flex",
    alignItems: "baseline",
    gap: "8px",
    minWidth: "0",
    marginTop: "2px",
  },
  glBigrow: {
    display: "flex",
    alignItems: "baseline",
    gap: "10px",
    minWidth: "0",
  },
  glCap: {
    alignSelf: "center",
    color: "var(--label-2)",
    fontSize: "var(--fs-footnote)",
    lineHeight: "1.3",
    textAlign: "center",
    fontFamily: "inherit",
  },
  glAndHead: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: ".75rem",
    color: "var(--label-2)",
  },
  glStrip: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    minWidth: "0",
  },
})
