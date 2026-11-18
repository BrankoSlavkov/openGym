import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  dfcRow: {
    marginBottom: "12px",
  },
  dfcScale: {
    display: "grid",
    gridTemplateColumns: "repeat(5,1fr)",
    gap: "4px",
    background: "var(--surface-2)",
    borderRadius: "12px",
    padding: "3px",
  },
  dfcLightT: {
    fontWeight: "600",
    color: "var(--label)",
  },
})

export const componentStyles = stylex.create({
  dfcQ: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "var(--fs-subhead)",
    fontWeight: "600",
    color: "var(--label)",
    marginBottom: "6px",
  },
  dfcEnds: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    marginTop: "4px",
    fontSize: "var(--fs-caption)",
    color: "var(--label-2)",
  },
  dfcLight: {
    background: "var(--surface-2)",
    borderRadius: "var(--r)",
    padding: "12px 14px",
    margin: "4px 0 14px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
})
