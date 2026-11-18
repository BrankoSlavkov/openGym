import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  hcBodyGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "12px 10px",
    marginTop: "10px",
  },
  hcBodyK: {
    fontSize: "var(--fs-caption)",
    color: "var(--label-2)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  hcBodyS: {
    fontSize: "var(--fs-caption)",
    color: "var(--label-3)",
  },
})

export const componentStyles = stylex.create({
  hcBodyCell: {
    minWidth: "0",
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
})
