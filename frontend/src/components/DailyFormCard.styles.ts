import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  dfcVitalK: {
    fontSize: "var(--fs-caption)",
    color: "var(--label-2)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  dfcVitalS: {
    fontSize: "var(--fs-caption)",
    color: "var(--label-2)",
  },
  dfcIns: {
    display: "flex",
    flexDirection: "column",
    marginTop: "12px",
    background: "var(--surface-2)",
    borderRadius: "var(--r)",
    overflow: "hidden",
  },
  dfcInM: {
    flex: "1",
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  dfcInT: {
    fontSize: "var(--fs-subhead)",
    color: "var(--label)",
    fontWeight: "500",
  },
  dfcInS: {
    fontSize: "var(--fs-caption)",
    color: "var(--label-2)",
  },
})

export const componentStyles = stylex.create({
  dfcVital: {
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
})
