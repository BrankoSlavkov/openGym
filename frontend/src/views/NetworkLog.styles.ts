import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  netlogHero: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: "6px",
    padding: "8px 16px 22px",
  },
  netlogIco: {
    display: "grid",
    placeItems: "center",
    width: "52px",
    height: "52px",
    borderRadius: "16px",
    background: stylex.firstThatWorks("color-mix(in srgb, var(--green) 16%, transparent)", "rgba(48,209,88,.16)"),
    color: "var(--green)",
    fontSize: "1.625rem",
  },
  netlogN: {
    fontSize: "var(--fs-title2)",
    fontWeight: "700",
    letterSpacing: "-.01em",
    fontVariantNumeric: "tabular-nums",
    marginTop: "6px",
  },
  netlogLead: {
    margin: "0",
    maxWidth: "34ch",
    fontSize: "var(--fs-subhead)",
    color: "var(--label-2)",
    lineHeight: "1.4",
    textWrap: "pretty",
  },
  netlogUrl: {
    fontFamily: "ui-monospace,SFMono-Regular,Menlo,monospace",
    fontSize: "var(--fs-footnote)",
    wordBreak: "break-all",
  },
})
