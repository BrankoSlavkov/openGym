import * as stylex from '@stylexjs/stylex'

export const styles = stylex.create({
  sipPreview: {
    display: "grid",
    gap: "10px",
    padding: "14px",
    borderRadius: "var(--r-lg)",
    background: "var(--surface)",
  },
  sipEmoji: {
    display: "grid",
    gridTemplateColumns: "repeat(8,1fr)",
    gap: "6px",
    marginBottom: "10px",
  },
})

export const componentStyles = stylex.create({
  sipPLine: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "var(--fs-callout)",
  },
  sipPWeek: {
    display: "grid",
    gridTemplateColumns: "repeat(7,1fr) 26px",
    gap: "5px",
  },
})
