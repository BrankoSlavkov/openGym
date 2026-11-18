import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  measureForm: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "11px 10px",
  },
  measureOptions: {
    margin: "12px 0 16px",
  },
})

export const componentStyles = stylex.create({
  measurePreview: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px 12px",
    marginTop: "11px",
    paddingTop: "10px",
    borderTop: "1px solid var(--sep)",
    fontSize: "var(--fs-caption)",
    color: "var(--label-2)",
  },
})
