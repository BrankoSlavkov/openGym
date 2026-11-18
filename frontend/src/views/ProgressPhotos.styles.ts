import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  ppStep: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "16px",
    marginTop: "8px",
    fontVariantNumeric: "tabular-nums",
  },
  ppGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill,minmax(96px,1fr))",
    gap: "6px",
  },
  ppCheck: {
    position: "absolute",
    insetInlineEnd: "5px",
    top: "5px",
    width: "20px",
    height: "20px",
    borderRadius: "99px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--acc)",
    color: "var(--on-acc)",
    fontSize: "var(--fs-caption2)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "700",
  },
  ppCta: {
    position: "sticky",
    bottom: "calc(var(--sab) + 10px)",
    display: "flex",
    justifyContent: "center",
    marginTop: "14px",
  },
})

export const componentStyles = stylex.create({
  ppPreview: {
    height: "min(34vh,260px)",
    borderRadius: "var(--r-lg)",
    overflow: "hidden",
    background: "var(--surface-2)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "var(--label-3)",
    fontSize: "1.75rem",
  },
  ppActions: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
    marginBottom: "12px",
  },
  ppMonth: {
    marginBottom: "18px",
  },
})
