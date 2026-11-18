import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  glStickyMark: {
    height: "1px",
    marginBottom: "-1px",
  },
  glStatus: {
    marginTop: "4px",
  },
  glLede: {
    margin: "0 4px 14px",
    color: "var(--label-2)",
    fontSize: "var(--fs-footnote)",
    lineHeight: "var(--lh-small)",
  },
  glPreviewHead: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    margin: "4px 0 8px",
  },
})

export const componentStyles = stylex.create({
  glSettings: {
    display: "flex",
    flexDirection: "column",
  },
  glLook: {
    padding: "12px 16px",
  },
})
